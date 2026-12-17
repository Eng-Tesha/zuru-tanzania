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
// Keys mirror translation_keys in migration 008.
const EN_DEFAULTS = {
  'menu.destinations': 'Destinations',
  'menu.tours': 'Tours',
  'menu.bookings': 'My bookings',
  'menu.safety': 'Safety',
  'menu.language': 'Language',
  'menu.plan': 'Plan your trip',
  'btn.search': 'Search',
  'btn.book': 'Book now',
  'btn.login': 'Sign in',
  'btn.signup': 'Create account',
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
  useEffect(() => {
    if (locale === 'en') {
      document.documentElement.lang = 'en';
      return undefined;
    }
    let alive = true;
    api.get('/ai/phrases', { params: { locale } })
      .then((r) => {
        if (!alive) return;
        const phrases = r.data?.data?.[locale];
        // Merge over English so missing keys fall back to English text.
        setFetched({ locale, dict: { ...EN_DEFAULTS, ...(phrases || {}) } });
        document.documentElement.lang = locale;
      })
      .catch(() => {
        // offline: keep English fallback
        if (alive) setFetched({ locale, dict: EN_DEFAULTS });
      });
    return () => { alive = false; };
  }, [locale]);

  const dict = locale === 'en' || fetched?.locale !== locale ? EN_DEFAULTS : fetched.dict;
  const loaded = locale === 'en' || fetched?.locale === locale;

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
