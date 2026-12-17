// Lightweight i18n runtime on top of the existing /ai/phrases translation API.
//
// The backend stores key/label rows in translation_keys (migration 008) and
// exposes GET /api/ai/phrases?locale=xx -> { data: { key: value, ... } }. This
// module caches a locale in localStorage, exposes a tiny language context and a
// `t(key)` hook so any component can swap visible strings when the user picks a
// different language on the /language page.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';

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
  'home.tours_unit': 'tours',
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
};

function readStoredLocale() {
  try {
    return localStorage.getItem(STORAGE_KEY) || 'en';
  } catch {
    return 'en';
  }
}

export function LanguageProvider({ children }) {
  const [locale, setLocaleState] = useState(readStoredLocale);
  // Fetched phrases tagged with the locale they belong to, so a stale response
  // is never shown after switching languages.
  const [fetched, setFetched] = useState(null);

  // Load the chosen locale's phrases from the backend once, and reload on change.
  // English is fetched too so admin edits on the /translations page take effect.
  useEffect(() => {
    let alive = true;
    document.documentElement.lang = locale;
    api.get('/ai/phrases', { params: { locale } })
      .then((r) => {
        if (!alive) return;
        const phrases = r.data?.data?.[locale];
        // Merge over English so missing keys fall back to English text.
        setFetched({ locale, dict: { ...EN_DEFAULTS, ...(phrases || {}) } });
      })
      .catch(() => {
        // offline: keep English fallback
        if (alive) setFetched({ locale, dict: EN_DEFAULTS });
      });
    return () => { alive = false; };
  }, [locale]);

  const dict = fetched?.locale !== locale ? EN_DEFAULTS : fetched.dict;
  const loaded = fetched?.locale === locale;

  const setLocale = useCallback((code) => {
    const known = SUPPORTED.find((s) => s.code === code);
    if (!known) return;
    setLocaleState(code);
    try { localStorage.setItem(STORAGE_KEY, code); } catch { /* private mode */ }
  }, []);

  // Translator: falls back to English default, then to the key itself.
  const t = useCallback(
    (key, fallback) => {
      const v = dict[key];
      if (v) return v;
      if (fallback != null) return fallback;
      return EN_DEFAULTS[key] || key;
    },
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
    return { locale: 'en', setLocale: () => {}, t: (k, fb) => EN_DEFAULTS[k] ?? fb ?? k, loaded: false, supported: SUPPORTED };
  }
  return ctx;
}
