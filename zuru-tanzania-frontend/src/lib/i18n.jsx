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
