// Lightweight i18n runtime on top of the existing /ai/phrases translation API.
//
// The backend stores key/label rows in translation_keys (migration 008) and
// exposes GET /api/ai/phrases?locale=xx -> { data: { key: value, ... } }. This
// module caches a locale in localStorage, exposes a tiny language context and a
// `t(key)` hook so any component can swap visible strings when the user picks a
// different language on the /language page.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api, { getAccessToken } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

const STORAGE_KEY = 'zuru_lang';
const SUPPORTED = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'sw', label: 'Swahili', flag: '🇹🇿' },
  { code: 'fr', label: 'French', flag: '🇫🇷' },
  { code: 'de', label: 'German', flag: '🇩🇪' },
];

const LangContext = createContext(null);

// Bundled English defaults so the UI renders before/without the API.
// Keys mirror translation_keys in the backend migrations (008, 011, 013, 015).
// If a key is missing here and in the API, the last part of the key is shown
// as readable words (for example home.flights_title -> "Flights title").
const looksLikeKey = (value) =>
  typeof value === 'string' && /^[a-z0-9_]+(\.[a-z0-9_]+)+$/i.test(value.trim());

function humanizeKey(key) {
  const leaf = String(key || '').split('.').pop() || '';
  const words = leaf.replace(/[_-]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}

function resolvePhrase(dict, key, fallback) {
  const value = dict?.[key];
  if (typeof value === 'string' && value.trim() && !looksLikeKey(value)) return value;
  if (fallback != null && String(fallback).trim() && !looksLikeKey(fallback)) return fallback;
  const english = EN_DEFAULTS[key];
  if (english) return english;
  return humanizeKey(key) || String(key || '');
}
const EN_DEFAULTS = {
  // Navigation
  'menu.destinations': 'Destinations',
  'menu.tours': 'Tours',
  'menu.bookings': 'My bookings',
  'menu.safety': 'Safety',
  'menu.language': 'Language',
  'menu.plan': 'Plan your trip',
  'nav.places': 'Places',
  'nav.things_to_do': 'Things to Do',
  'nav.stays': 'Stays',
  'nav.restaurants': 'Restaurants',
  'nav.plan': 'Plan with AI',
  'nav.wallet': 'Wallet',
  'nav.language': 'Language & currency',
  'nav.main': 'Main navigation',
  'nav.lang_label': 'Language',
  'nav.currency_label': 'Currency',
  'nav.currency_note': 'Prices are shown in Tanzanian Shillings (TZS).',
  'nav.currency_open': 'Open currency converter',
  'nav.language_all': 'All language settings',
  'nav.join': 'Join Zuru',
  'nav.signin': 'Sign in',
  'nav.profile': 'Profile',
  'nav.bookings': 'My bookings',
  'nav.dashboard': 'Dashboard',
  'nav.signout': 'Sign out',
  'nav.menu_open': 'Open menu',
  'nav.menu_close': 'Close menu',
  'nav.new': 'NEW',
  // Common buttons
  'btn.search': 'Search',
  'btn.book': 'Book now',
  'btn.login': 'Sign in',
  'btn.signup': 'Create account',
  'common.page': 'Page',
  'common.of': 'of',
  // Footer
  'footer.explore': 'Explore',
  'footer.book': 'Book your trip',
  'footer.smart': 'Travel smart',
  'footer.account': 'Account',
  'footer.tagline': 'Discover. Plan. Experience Tanzania. Your all-in-one travel companion for an unforgettable East African journey.',
  'footer.rights': 'All rights reserved.',
  'footer.destinations': 'Destinations',
  'footer.places': 'Places to see',
  'footer.things_to_do': 'Things to do',
  'footer.map': 'Map of Tanzania',
  'footer.plan': 'Plan with AI',
  'footer.flights': 'Flights',
  'footer.stays': 'Stays & lodges',
  'footer.restaurants': 'Restaurants',
  'footer.transport': 'Public transport',
  'footer.currency': 'Currency exchange',
  'footer.hospitals': 'Hospitals & health',
  'footer.safety': 'Safety hub',
  'footer.offline': 'Offline mode',
  'footer.language': 'Language and currency',
  'footer.translations': 'Translations',
  'footer.signin': 'Sign in',
  'footer.signup': 'Create account',
  'footer.bookings': 'My bookings',
  // Home
  'home.eyebrow': 'Your Tanzania Journey Starts Here',
  'home.discover': 'Discover',
  'home.tanzania': 'Tanzania',
  'home.subtitle': 'Serengeti safaris. Zanzibar beaches. Kilimanjaro summits. Book your whole journey in one place.',
  'home.search_placeholder': 'Search tours — safari, beach, trekking…',
  'home.search_cta': 'Explore',
  'home.destinations_title': 'Iconic Destinations',
  'home.destinations_sub': "From the Serengeti savanna to Zanzibar's coral shores",
  'home.view_all': 'View all →',
  'home.destinations_empty': 'No destinations yet.',
  'home.tours_title': 'Top Rated Tours',
  'home.tours_sub': 'Safaris, treks and cultural experiences, highest rated first',
  'home.browse_tours': 'Browse all tours →',
  'home.tours_empty': 'No tours published yet.',
  'home.tours_empty_hint': 'New tours are on the way. Check back soon for safaris and treks.',
  'home.tours_unit': 'tours',
  'home.tour_one': 'tour',
  'home.destinations_empty_hint': 'New places are on the way. Browse all destinations in the meantime.',
  'home.flights_title': 'Flights Across Tanzania',
  'home.flights_sub': 'Compare fares for routes into, out of and across Tanzania',
  'home.view_flights': 'View all flights →',
  'home.flights_empty': 'No flights listed yet',
  'home.flights_empty_hint': 'New routes and fares are added regularly.',
  'home.stays_title': 'Stays & Lodges',
  'home.stays_sub': 'Beach resorts, safari camps and city hotels across Tanzania',
  'home.view_stays': 'View all stays →',
  'home.stays_empty': 'No stays listed yet',
  'home.stays_empty_hint': 'New lodges and hotels are added regularly.',
  'home.restaurants_title': 'Restaurants & Dining',
  'home.restaurants_sub': 'Local kitchens, cafés and fine dining across Tanzania',
  'home.view_restaurants': 'View all restaurants →',
  'home.restaurants_empty': 'No restaurants listed yet',
  'home.restaurants_empty_hint': 'New places to eat are added regularly.',
  'home.open_now': 'Open now',
  'home.ai_eyebrow': 'Plan with AI',
  'home.ai_planner_cta': 'Let our AI trip planner build your Tanzania itinerary',
  'home.ai_planner_desc': 'Tell us your dates, budget and interests. Get a day-by-day plan in seconds.',
  'home.ai_plan': 'Plan my trip',
  'home.explore_destination': 'Explore',
  'home.view_stay': 'View stay',
  'home.available': 'Available',
  'home.review_one': 'review',
  'home.review_many': 'reviews',
  // Destinations
  'destinations.title': 'Destinations',
  'destinations.subtitle': 'Parks, beaches, mountains and heritage cities across Tanzania.',
  'destinations.home': '← Home',
  'destinations.search': 'Search',
  'destinations.search_placeholder': 'e.g. Serengeti, Zanzibar…',
  'destinations.all_regions': 'All regions',
  'destinations.empty_title': 'No destinations found',
  'destinations.empty_hint': 'Try a different region or search term.',
  // Tours
  'tours.title': 'Tours',
  'tours.subtitle': 'Safaris, treks and cultural experiences across Tanzania.',
  'tours.search': 'Search',
  'tours.search_placeholder': 'e.g. Serengeti, trekking…',
  'tours.category': 'Category',
  'tours.all_categories': 'All categories',
  'tours.sort': 'Sort by',
  'tours.sort_newest': 'Newest',
  'tours.sort_price_asc': 'Price: low to high',
  'tours.sort_price_desc': 'Price: high to low',
  'tours.sort_rating': 'Top rated',
  'tours.sort_duration': 'Shortest first',
  'tours.empty_title': 'No tours match your filters',
  'tours.empty_hint': 'Try a different category or search term.',
  'tours.prev': '← Prev',
  'tours.next': 'Next →',
  // Places
  'places.title': 'Places',
  'places.subtitle': 'National parks, historic sites, beaches, museums and tourist attractions across Tanzania.',
  'places.home': '← Home',
  'places.search': 'Search places',
  'places.search_placeholder': 'e.g. Serengeti, Zanzibar, Kilwa…',
  'places.type': 'Type',
  'places.all': 'All',
  'places.type_national_park': 'National parks',
  'places.type_historic_site': 'Historic sites',
  'places.type_beach': 'Beaches',
  'places.type_attraction': 'Tourist attractions',
  'places.type_museum': 'Museums',
  'places.region': 'Region',
  'places.all_regions': 'All regions',
  'places.empty_title': 'No places found',
  'places.empty_hint': 'Try a different search or filter.',
  // Auth
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.forgot': 'Forgot your password?',
  'auth.login_title': 'Login to your account',
  'auth.login_subtitle': 'Enter your email below to login to your account',
  'auth.sign_up': 'Sign Up',
  'auth.login_btn': 'Login',
  'auth.signing_in': 'Signing in…',
  'auth.register_title': 'Create your account',
  'auth.register_subtitle': 'Enter your details below to start planning your Tanzania trip',
  'auth.login_link': 'Login',
  'auth.full_name': 'Full name',
  'auth.phone': 'Phone (Tanzanian)',
  'auth.password_hint': 'At least 8 characters.',
  'auth.create_btn': 'Create account',
  'auth.creating': 'Creating…',
  // Safety hub
  'safety.title': 'Safety first',
  'safety.subtitle': 'Emergency contacts, scam alerts, health advice and local laws so you can travel with confidence in Tanzania and Zanzibar.',
  'safety.emergency_title': 'Emergency contacts',
  'safety.scam_title': 'Scam alert',
  'safety.health_title': 'Health info',
  'safety.laws_title': 'Local laws',
  'safety.plan_btn': '🗺️ Plan your trip',
  'safety.offline_btn': '📴 Offline access',
  'safety.language_btn': '🌍 Language',
  'safety.translations_btn': '🗒️ Translations',
  // Language page
  'language.title': 'Languages',
  'language.subtitle': 'Switch the language used across the app. Your choice is remembered on this device.',
  'language.home': '← Home',
  'language.active': 'Active',
  'language.note_api': "Translations are served from the app's translation API. Missing keys fall back to English.",
  // Common
  'common.back_home': '← Back to Home',
  'common.back_login': 'Back to login',
  'common.not_found_title': 'Page not found',
  'common.back_home_arrow': 'Back home →',
  'common.not_found_hint': 'It may be unpublished or removed.',
  'common.destination_not_found': 'Destination not found',
  'common.tour_not_found': 'Tour not found',
  'common.place_not_found': 'Place not found',
  'common.no_description': 'No description yet.',
  'common.photos': 'Photos',
  'common.no_photos': 'No photos yet.',
  // Forgot password
  'forgot.title': 'Forgot your password?',
  'forgot.subtitle': 'Enter your account email and we will send you a reset link.',
  'forgot.default_message': 'If that account exists, a reset link is on its way.',
  'forgot.error': 'Could not request a reset link',
  'forgot.dev_mode': 'Development mode:',
  'forgot.open_link': 'open the reset link',
  'forgot.sending': 'Sending…',
  'forgot.submit': 'Send reset link',
  // Reset password
  'reset.title': 'Choose a new password',
  'reset.subtitle': 'Your reset link can only be used once.',
  'reset.mismatch': 'Passwords do not match.',
  'reset.success': 'Password updated. Please sign in with your new password.',
  'reset.error': 'Could not reset your password',
  'reset.missing': 'This reset link is missing its token. Request a new one.',
  'reset.new_link': 'Request a new reset link',
  'reset.new_password': 'New password',
  'reset.confirm': 'Confirm new password',
  'reset.updating': 'Updating…',
  'reset.submit': 'Reset password',
  // Verify email
  'verify.title': 'Email verification',
  'verify.missing': 'This link is missing its verification token.',
  'verify.default_success': 'Email verified',
  'verify.error': 'This verification link is invalid or has expired',
  'verify.go_profile': 'Go to profile',
  'verify.go_login': 'Go to login',
  'verify.home': 'Home',
  // Destination detail
  'destination.tours_in': 'Tours in',
  'destination.empty_title': 'No tours here yet',
  'destination.empty_hint': 'Check back soon, or browse other destinations.',
  'destination.all': 'All destinations',
  // Tour detail
  'tour.review_title': 'Leave a review',
  'tour.review_placeholder': 'How was your trip?',
  'tour.review_posting': 'Posting…',
  'tour.review_submit': 'Post review',
  'tour.review_note': 'You can only review a tour after a completed booking.',
  'tour.review_error': 'Could not submit review',
  'tour.pick_departure': 'Pick a departure date first.',
  'tour.book_error': 'Could not create booking',
  'tour.included': "What's included",
  'tour.review_one': 'review',
  'tour.review_many': 'reviews',
  'tour.reviews': 'Reviews',
  'tour.no_reviews': 'No reviews yet.',
  'tour.per_person': 'per person',
  'tour.day': 'day',
  'tour.days': 'days',
  'tour.no_departures': 'No upcoming departures scheduled.',
  'tour.departure': 'Departure date',
  'tour.seat': 'seat',
  'tour.seats': 'seats',
  'tour.left': 'left',
  'tour.travellers': 'Travellers',
  'tour.traveller': 'traveller',
  'tour.total': 'Total',
  'tour.booking': 'Booking…',
  'tour.sold_out': 'Sold out',
  // Place detail
  'place.offerings_title': "What's offered at",
  'place.offerings_sub': 'Everything you can do, see, eat, or experience in this specific area.',
  'place.about': 'About',
  'place.in_area': 'In this area',
  'place.wildlife': 'Wildlife viewing',
  'place.wildlife_sub': '4x4 · walking · balloon',
  'place.guided': 'Guided tours',
  'place.guided_sub': 'Cultural · historic · coastal',
  'place.water': 'Water activities',
  'place.water_sub': 'Snorkelling · diving · sailing',
  'place.local': 'Local experiences',
  'place.local_sub': 'Farms · villages · markets',
  'place.accommodation': 'Accommodation',
  'place.accommodation_sub': 'Lodges · camps · hotels',
  'place.all_places': 'All places',
  // Currency
  'currency.back_home': '← Back to Home',
  'currency.title': 'Currency Converter',
  'currency.subtitle': 'Live exchange rates against the Tanzanian Shilling (TZS).',
  'currency.convert_title': 'Convert TZS',
  'currency.amount': 'Amount (TZS)',
  'currency.to': 'To',
  'currency.load_error': 'Could not load rates',
  'currency.snapshot_note': 'Live conversion unavailable — using the stored snapshot rate.',
  'currency.converting': 'Converting…',
  'currency.loading': 'Loading rates…',
  // My bookings
  'bookings.title': 'My bookings',
  'bookings.empty_title': 'No bookings yet',
  'bookings.empty_hint': 'Browse tours and book your first trip.',
  'bookings.status_pending': 'pending',
  'bookings.status_confirmed': 'confirmed',
  'bookings.status_cancelled': 'cancelled',
  'bookings.status_completed': 'completed',
  // Profile
  'profile.title': 'Your profile',
  'profile.verified': 'email verified',
  'profile.unverified': 'email unverified',
  'profile.resend': 'Resend verification email',
  'profile.dev_link': 'Dev link:',
  'profile.verify': 'Verify email',
  'profile.photo': 'Profile photo',
  'profile.change_photo': 'Change photo',
  'profile.upload_photo': 'Upload photo',
  'profile.phone': 'Phone',
  'profile.updated': 'Profile updated.',
  'profile.photo_updated': 'Profile photo updated.',
  'profile.photo_error': 'Could not save your new photo',
  'profile.verify_sent': 'Verification link sent.',
  'profile.verify_error': 'Could not send the verification email',
  'profile.pw_changed': 'Password changed. Please sign in with your new password.',
  'profile.saving': 'Saving…',
  'profile.save': 'Save changes',
  'profile.change_password': 'Change password',
  'profile.current_password': 'Current password',
  'profile.update_password': 'Update password',
  // Booking detail, directories and admin
  'common.cancel': "Cancel",
  'common.for': "for",
  'booking.not_found': "Booking not found.",
  'booking.back': "← My bookings",
  'booking.load_error': "Could not load booking",
  'booking.customer': "Customer",
  'booking.seats': "Seats",
  'booking.discount': "Discount",
  'booking.total': "Total",
  'booking.amount_paid': "Amount paid",
  'booking.amount_due': "Amount due",
  'booking.deposit': "Deposit required",
  'booking.payments': "Payments",
  'booking.refund_ref': "Refund ref:",
  'booking.refresh_status': "Refresh status",
  'booking.simulate_paid': "simulate paid",
  'booking.simulate_failed': "simulate failed",
  'booking.pay_started': "Payment initiated. Approve the prompt on your phone.",
  'booking.pay_error': "Could not start payment",
  'booking.refreshed': "Payment status refreshed.",
  'booking.refresh_error': "Could not refresh payment status",
  'booking.cancel_confirm': "Cancel this booking?",
  'booking.checkout_open': "Open checkout page →",
  'booking.pay_title': "Pay with mobile money",
  'booking.method': "Method",
  'booking.phone': "Phone number",
  'booking.starting': "Starting…",
  'booking.pay': "Pay",
  'booking.cancel_booking': "Cancel booking",
  'payments.status_pending': "pending",
  'payments.status_successful': "successful",
  'payments.status_failed': "failed",
  'payments.status_refunded': "refunded",
  'flights.title': "Find Flights",
  'flights.subtitle': "Search flight offers into, out of and across Tanzania.",
  'flights.hero_eyebrow': 'Explore Tanzania by air',
  'flights.hero_line': 'The journey is yours.',
  'flights.route_preview': 'A little closer',
  'flights.route_preview_hint': 'From the coast to the islands, find your way around Tanzania.',
  'flights.search_title': 'Plan your route',
  'flights.search_hint': 'Choose your airports and travel date to see available options.',
  'flights.one_way': 'One way',
  'flights.swap': 'Swap origin and destination',
  'flights.from': "From",
  'flights.from_placeholder': "e.g. DAR",
  'flights.to': "To",
  'flights.to_placeholder': "e.g. ZNZ",
  'flights.departure_date': "Departure date",
  'flights.cabin': "Cabin",
  'flights.cabin_any': "Any cabin",
  'flights.cabin_economy': "Economy",
  'flights.cabin_business': "Business",
  'flights.cabin_first': "First",
  'flights.max_price': "Max price",
  'flights.any': "Any",
  'flights.search_btn': "Search flights",
  'flights.clear': "Clear",
  'flights.currency_hint': 'Set a maximum fare in Tanzanian shillings.',
  'flights.route_eyebrow': 'Made for Tanzania',
  'flights.popular_routes': 'Popular routes',
  'flights.routes_hint': 'Select a route to fill your search.',
  'flights.route_dar_znz': 'Dar es Salaam to Zanzibar',
  'flights.route_dar_jro': 'Dar es Salaam to Kilimanjaro',
  'flights.route_jro_znz': 'Kilimanjaro to Zanzibar',
  'flights.results_eyebrow': 'Your search',
  'flights.results_title': 'Flight options',
  'flights.results_count': 'options found',
  'flights.live_source': 'Live Amadeus offers',
  'flights.catalog_source': 'Zuru route inventory',
  'flights.fare_label': 'Fare',
  'flights.search_only': 'Search offer · booking not available',
  'flights.load_error': "Could not search flights",
  'flights.api_unavailable': 'Flight search cannot connect right now. Check the backend connection and try again.',
  'flights.empty_title': "No flights found",
  'flights.empty_hint': "Try a different route, date or cabin.",
  'flights.departs': "Departs",
  'flights.baggage': "Baggage:",
  'flights.unavailable': "Unavailable",
  'flights.nonstop': "Non-stop",
  'hotels.title': "Where to Stay",
  'hotels.subtitle': "Hotels, lodges, resorts, camps and apartments across Tanzania.",
  'hotels.search_placeholder': "Search stays by name or city…",
  'hotels.loading': "Loading stays…",
  'hotels.load_error': "Could not load stays",
  'hotels.empty': "No stays found.",
  'hotels.empty_for': "No stays found for",
  'hotels.per_night': "/ night",
  'hotels.price_on_request': "Price on request",
  // Stay detail page
  'stay.all_stays': "All stays",
  'stay.breadcrumb': "Breadcrumb",
  'stay.about': "About this stay",
  'stay.amenities': "Amenities",
  'stay.highlights': "Highlights",
  'stay.details': "Stay details",
  'stay.location': "Location",
  'stay.category': "Category",
  'stay.star_rating': "Star rating",
  'stay.check_in': "Check-in",
  'stay.check_out': "Check-out",
  'stay.max_guests': "Max guests",
  'stay.guests': "guests",
  'stay.price_per_night': "Price per night",
  'stay.availability': "Availability",
  'stay.available': "Available",
  'stay.unavailable': "Currently unavailable",
  'stay.booking': "Booking",
  'stay.booking_note': 'Choose your dates and room to see an estimated total. Payment is not collected in this step.',
  'stay.reservation_title': 'Reserve your stay',
  'stay.room': 'Room',
  'stay.guests_count': 'Guests',
  'stay.rooms_count': 'Rooms',
  'stay.nights': 'nights',
  'stay.estimated_total': 'Estimated total',
  'stay.up_to': 'Up to',
  'stay.rooms_loading': 'Loading available rooms…',
  'stay.rooms_load_error': 'Could not load rooms',
  'stay.no_rooms': 'No rooms are currently available to reserve at this stay.',
  'stay.unavailable_reservation': 'This stay is currently unavailable for reservations.',
  'stay.sign_in_required': 'Sign in to reserve this room.',
  'stay.reserve': 'Reserve stay',
  'stay.reserving': 'Creating reservation…',
  'stay.reservation_error': 'Could not create reservation',
  'stay.reservation_created': 'Reservation request created',
  'stay.reservation_reference': 'Reference',
  'stay.payment_not_processed': 'Your reservation is saved, but payment has not been processed.',
  'stay.browse_tours': "Browse tours",
  'stay.browse_destinations': "Explore destinations",
  'stay.explore_area': "Explore the area",
  'stay.not_found': "Stay not found",
  'stay.load_error': "Could not load this stay",
  'restaurants.title': "Restaurants & Dining",
  'restaurants.subtitle': "Find local kitchens, cafés and fine dining across Tanzania.",
  'restaurants.eyebrow': 'A taste of Tanzania',
  'restaurants.directory_eyebrow': 'Find your table',
  'restaurants.directory_title': 'Places to dine',
  'restaurants.places_to_dine': 'places to dine',
  'restaurants.search_label': 'Search restaurants',
  'restaurants.search_placeholder': "Search restaurants, cuisine or city…",
  'restaurants.loading': "Loading restaurants…",
  'restaurants.load_error': "Could not load restaurants",
  'restaurants.empty': "No restaurants found.",
  'restaurants.empty_for': "No restaurants found for",
  'restaurants.empty_hint': 'Try another search to discover places to eat.',
  'restaurants.open_now': "Open now",
  'restaurants.check_hours': "Check hours",
  'restaurants.reserve_table': 'Reserve a table',
  'restaurants.reservation_eyebrow': 'Table reservation',
  'restaurants.reservation_hint': 'Choose a date, time and party size. The restaurant will confirm your request.',
  'restaurants.date': 'Date',
  'restaurants.time': 'Time',
  'restaurants.guests': 'Guests',
  'restaurants.special_requests': 'Special requests',
  'restaurants.special_requests_placeholder': 'Dietary needs, accessibility, or a special occasion…',
  'restaurants.request_reservation': 'Request reservation',
  'restaurants.submitting': 'Sending request…',
  'restaurants.reference': 'Reference',
  'restaurants.reservation_created': 'Reservation request sent',
  'restaurants.confirmation_note': 'The restaurant will confirm availability. No payment has been taken.',
  'restaurants.sign_in_required': 'Sign in to request a table.',
  'restaurants.reservation_error': 'Could not create reservation',
  'restaurants.close_reservation': 'Close reservation',
  'transport.title': "Getting Around",
  'transport.subtitle': "Dala-dala, BRT, ferries, trains and shuttles — routes, fares and schedules.",
  'transport.search_placeholder': "Search routes, operators or stops…",
  'transport.loading': "Loading routes…",
  'transport.load_error': "Could not load transport routes",
  'transport.empty': "No routes found.",
  'transport.empty_for': "No routes found for",
  'transport.fare_na': "Fare n/a",
  'transport.type_bus': "Bus",
  'transport.type_daladala': "Daladala",
  'transport.type_bodaboda': "Bodaboda",
  'transport.type_ferry': "Ferry",
  'transport.type_train': "Train",
  'transport.type_minibus': "Minibus",
  'transport.type_shuttle': "Shuttle",
  'hospitals.title': "Hospitals & Clinics",
  'hospitals.subtitle': "Find hospitals, clinics and pharmacies — with emergency care when you need it.",
  'hospitals.search_placeholder': "Search by name, city or speciality…",
  'hospitals.emergency_only': "Emergency only",
  'hospitals.loading': "Loading facilities…",
  'hospitals.load_error': "Could not load facilities",
  'hospitals.empty': "No facilities found.",
  'hospitals.empty_for': "No facilities found for",
  'hospitals.emergency': "Emergency",
  'admin.dashboard': "Dashboard",
  'admin.signed_in_as': "Signed in as",
  'admin.role_user': "user",
  'admin.role_operator': "operator",
  'admin.role_admin': "admin",
  'admin.tab_overview': "Overview",
  'admin.tab_destinations': "Destinations",
  'admin.tab_tours': "Tours",
  'admin.tab_bookings': "Bookings",
  'admin.tab_payments': "Payments",
  'admin.tab_users': "Users",
  'admin.overview_admins_only': "Overview stats are available to admins. Use the tabs above to manage your tours and bookings.",
  'admin.stat_total_users': "Total users",
  'admin.stat_published_tours': "Published tours",
  'admin.stat_confirmed_bookings': "Confirmed bookings",
  'admin.stat_total_revenue': "Total revenue",
  'admin.revenue_by_month': "Revenue by month",
  'admin.no_revenue': "No revenue yet.",
  'admin.top_tours': "Top tours",
  'admin.no_bookings': "No bookings yet.",
  'admin.bookings': "bookings",
  'admin.seats': "seats",
  'admin.filter_status': "Filter by status",
  'admin.all': "All",
  'admin.no_bookings_plain': "No bookings.",
  'admin.mark_completed': "Mark completed",
  'admin.load_payments_error': "Could not load payments",
  'admin.refund': "Refund",
  'admin.the_customer': "the customer",
  'admin.optional_reason': "Optional reason",
  'admin.confirm_refund': "Confirm refund of",
  'admin.already_refunded': "This payment was already refunded.",
  'admin.refund_processed': "Refund processed.",
  'admin.refund_error': "Could not refund this payment",
  'admin.refunding': "Refunding…",
  'admin.payments_admins_only': "Only admins view all payments.",
  'admin.no_payments': "No payments.",
  'admin.destinations_admins_only': "Only admins manage destinations.",
  'admin.destination_one': "destination",
  'admin.destination_many': "destinations",
  'admin.tours': "tours",
  'admin.published': "published",
  'admin.draft': "draft",
  'admin.unpublish': "Unpublish",
  'admin.publish': "Publish",
  'admin.edit': "Edit",
  'admin.delete': "Delete",
  'admin.edit_destination': "Edit destination",
  'admin.add_destination': "Add destination",
  'admin.name': "Name",
  'admin.region': "Region",
  'admin.description': "Description",
  'admin.cover_url': "Cover image URL",
  'admin.cover_preview': "Cover preview",
  'admin.upload_cover_title': "Or upload a cover image",
  'admin.replace_cover': "Replace cover image",
  'admin.upload_cover': "Upload cover image",
  'admin.cover_save_error': "Could not save the uploaded cover image",
  'admin.saving': "Saving…",
  'admin.save_changes': "Save changes",
  'admin.create': "Create",
  'admin.delete_dest_q': "Delete",
  'admin.delete_dest_hint': "This only works if it has no tours.",
  'admin.tour_one': "tour",
  'admin.tour_many': "tours",
  'admin.departures': "Departures",
  'admin.edit_tour': "Edit tour",
  'admin.add_tour': "Add tour",
  'admin.destination': "Destination",
  'admin.select': "Select…",
  'admin.title': "Title",
  'admin.category': "Category",
  'admin.difficulty': "Difficulty",
  'admin.days': "Days",
  'admin.price_tzs': "Price (TZS)",
  'admin.capacity': "Capacity",
  'admin.delete_tour_q': "Delete",
  'admin.delete_tour_hint': "Only works with no bookings.",
  'admin.category_safari': "safari",
  'admin.category_beach': "beach",
  'admin.category_culture': "culture",
  'admin.category_hiking': "hiking",
  'admin.category_diving': "diving",
  'admin.category_wildlife': "wildlife",
  'admin.category_city': "city",
  'admin.difficulty_easy': "easy",
  'admin.difficulty_moderate': "moderate",
  'admin.difficulty_challenging': "challenging",
  'admin.all_tours': "← All tours",
  'admin.departures_dash': "— departures",
  'admin.start_date': "Start date",
  'admin.capacity_optional': "Capacity (optional)",
  'admin.adding': "Adding…",
  'admin.add_departure': "Add departure",
  'admin.remove_departure_confirm': "Remove this departure?",
  'admin.no_departures': "No departures yet.",
  'admin.remove': "Remove",
  'admin.booked': "booked",
  'admin.users_admins_only': "Only admins manage users.",
  'admin.search': "Search",
  'admin.search_placeholder': "Name or email…",
  'admin.you': "(you)",
  'admin.active': "active",
  'admin.disabled': "disabled",
  'admin.disable': "Disable",
  'admin.enable': "Enable",
  // Planner, offline, map and translations pages
  'common.safety_hub': "🛡️ Safety hub",
  'planner.title': "AI trip planner",
  'planner.alt': "AI trip planner day-by-day itinerary",
  'planner.caption': "Describe what you want and the assistant builds a day-by-day plan for your trip.",
  'planner.tab_new': "New plan",
  'planner.tab_history': "Saved plans",
  'planner.not_configured': "The AI planner is not configured on this server yet. Generating a plan will still return a basic fallback itinerary.",
  'planner.destination': "Destination",
  'planner.destination_placeholder': "e.g. Serengeti, Zanzibar, Kilimanjaro",
  'planner.start_date': "Start date",
  'planner.end_date': "End date",
  'planner.travellers': "Travellers",
  'planner.travellers_lc': "travellers",
  'planner.traveller': "traveller",
  'planner.budget_brief': "Budget brief",
  'planner.budget_placeholder': "e.g. TZS 1,500,000 for 4 days",
  'planner.extra_notes': "Extra notes",
  'planner.notes_placeholder': "Style, interests, must-sees, transport preferences…",
  'planner.generating': "Generating…",
  'planner.generate': "Generate plan",
  'planner.generated_saved': "Plan generated and saved.",
  'planner.load_plans_error': "Could not load saved plans",
  'planner.generate_error': "Could not generate your plan",
  'planner.unspecified': "Unspecified",
  'planner.any': "Any",
  'planner.edit': "Edit",
  'planner.open': "Open",
  'planner.empty_title': "No saved plans yet",
  'planner.empty_hint': "Create a new plan to see it here.",
  'planner.your_plan': "Your plan",
  'planner.change_destination': "Change destination",
  'planner.back_home': "Back home",
  'offline.title': "Offline access",
  'offline.alt': "Offline access — app cached pages",
  'offline.caption': "The app caches what you have seen on this device, so you can still open these pages without a signal.",
  'offline.online': "Online",
  'offline.offline': "Offline",
  'offline.restored': "Connection restored",
  'offline.no_signal': "Working without a signal",
  'offline.online_hint': "Cached pages will continue to load. New visits will be stored for later.",
  'offline.offline_hint': "The app is using the last synced cache. Refresh the page if your connection returns.",
  'offline.quick_access': "Quick access",
  'offline.no_cached': "No cached destinations yet.",
  'offline.loading': "Loading cached data…",
  'offline.refreshing': "Refreshing…",
  'offline.refresh': "Refresh cache",
  'map.title': "Map of Tanzania",
  'map.subtitle': "National parks, beaches, historic sites and attractions on one map.",
  'map.filter': "Filter",
  'map.empty_title': "No mapped places",
  'map.empty_hint': "Add coordinates to places to see them here.",
  'map.view_place': "View place →",
  'map.loading': "Loading…",
  'map.shown': "places shown · Maps © OpenStreetMap contributors",
  'translations.title': "Translations",
  'translations.banner_alt': "Translations editor for English, Swahili, French and German",
  'translations.banner_caption': "A wiki-style collection of app strings in multiple languages. Add or edit translations, or switch the view to another language.",
  'translations.load_error': "Could not load translations",
  'translations.add_edit': "Add or edit a translation",
  'translations.editing': "Editing:",
  'translations.key': "Key",
  'translations.key_placeholder': "e.g. menu.destinations",
  'translations.value': "Value",
  'translations.value_placeholder': "Translation in the selected language",
  'translations.saving': "Saving…",
  'translations.save': "Save",
  'translations.saved': "Saved.",
  'translations.save_failed': "Save failed.",
  'translations.locale': "Locale",
  'translations.empty': "No translations yet for this language.",
};

function readStoredLocale() {
  try {
    return localStorage.getItem(STORAGE_KEY) || 'en';
  } catch {
    return 'en';
  }
}

function hasStoredLocale() {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

export function LanguageProvider({ children }) {
  const { user } = useAuth();
  const [locale, setLocaleState] = useState(readStoredLocale);
  // Fetched phrases tagged with the locale they belong to, so a stale response
  // is never shown after switching languages.
  const [fetched, setFetched] = useState(null);
  const localeRef = useRef(locale);

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  // Load phrases from the language API on mount and whenever the locale changes.
  // All locales are fetched once so English fallbacks include admin edits and
  // missing keys fall back to English text.
  useEffect(() => {
    let alive = true;
    document.documentElement.lang = locale;
    api.get('/ai/phrases')
      .then((r) => {
        if (!alive) return;
        const all = r.data?.data || {};
        const dict = { ...EN_DEFAULTS, ...(all.en || {}), ...(all[locale] || {}) };
        setFetched({ locale, dict });
      })
      .catch(() => {
        // offline: keep English fallback
        if (alive) setFetched({ locale, dict: EN_DEFAULTS });
      });
    return () => { alive = false; };
  }, [locale]);

  // Once signed in, read the saved language preference. If this device already
  // has a stored choice, keep it and save it to the account instead.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    api.get('/ai/preferences')
      .then((r) => {
        if (!alive) return;
        const code = r.data?.data?.languageCode;
        if (!SUPPORTED.some((s) => s.code === code)) return;
        if (hasStoredLocale()) {
          const local = readStoredLocale();
          if (local !== code) api.patch('/ai/preferences', { languageCode: local }).catch(() => {});
        } else if (code !== localeRef.current) {
          setLocaleState(code);
          try { localStorage.setItem(STORAGE_KEY, code); } catch { /* private mode */ }
        }
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [userId]);

  const dict = fetched?.locale !== locale ? EN_DEFAULTS : fetched.dict;
  const loaded = fetched?.locale === locale;

  const setLocale = useCallback((code) => {
    const known = SUPPORTED.find((s) => s.code === code);
    if (!known) return;
    setLocaleState(code);
    try { localStorage.setItem(STORAGE_KEY, code); } catch { /* private mode */ }
    if (getAccessToken()) {
      api.patch('/ai/preferences', { languageCode: code }).catch(() => {});
    }
  }, []);

  // Translator: API value, then English default, then readable words.
  // Raw keys are never shown to customers.
  const t = useCallback(
    (key, fallback) => resolvePhrase(dict, key, fallback),
    [dict]
  );

  const value = useMemo(
    () => ({ locale, setLocale, t, loaded, supported: SUPPORTED }),
    [locale, setLocale, t, loaded]
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useLanguage() {
  const ctx = useContext(LangContext);
  if (!ctx) {
    // Safe default for components rendered outside the provider (tests, portal stubs).
    return { locale: 'en', setLocale: () => {}, t: (k, fb) => resolvePhrase(EN_DEFAULTS, k, fb), loaded: false, supported: SUPPORTED };
  }
  return ctx;
}
