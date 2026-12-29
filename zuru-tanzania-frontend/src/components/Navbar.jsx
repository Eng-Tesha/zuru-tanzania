import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Logo from './Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const LINKS = [
  { to: '/places', labelKey: 'nav.places' },
  { to: '/tours', labelKey: 'nav.things_to_do' },
  { to: '/stays', labelKey: 'nav.stays' },
  { to: '/restaurants', labelKey: 'nav.restaurants' },
  { to: '/destinations', labelKey: 'nav.destinations', fallback: 'Destinations' },
  { to: '/flights', labelKey: 'nav.flights', fallback: 'Flights' },
  { to: '/transport', labelKey: 'nav.transport', fallback: 'Transport' },
];

const Icon = ({ children, size = 18 }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const GlobeIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
  </Icon>
);

const SparkleIcon = () => (
  <Icon>
    <path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z" />
  </Icon>
);

const LogoutIcon = () => (
  <Icon>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </Icon>
);

const ChevronIcon = ({ open }) => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);

// Language buttons and the currency entry. The same panel is used in the
// desktop dropdown and inside the mobile drawer, so both stay in sync.
function LanguageCurrencyPanel({ locale, supported, setLocale, t, onNavigate, touch = false }) {
  return (
    <div>
      <p className="text-label font-medium text-muted">
        {t('nav.lang_label')}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {supported.map((l) => {
          const active = l.code === locale;
          return (
            <button
              key={l.code}
              type="button"
              onClick={() => setLocale(l.code)}
              aria-pressed={active}
              className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-input border px-3 py-2 text-sm transition-colors duration-200 ${
                active
                  ? 'border-teal bg-teal/10 font-semibold text-teal-dark'
                  : 'border-line text-charcoal hover:border-sand-dark hover:bg-ivory'
              }`}
            >
              <span className="flex items-center gap-2">
                <span aria-hidden="true">{l.flag}</span>
                {l.label}
              </span>
              {active && <span aria-hidden="true" className="text-teal">✓</span>}
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-label font-medium text-muted">
        {t('nav.currency_label')}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('nav.currency_note')}</p>
      <Link
        to="/currency"
        onClick={onNavigate}
        className={`${touch ? 'min-h-[44px]' : 'mt-2'} inline-flex items-center gap-1 text-sm font-semibold text-teal transition-colors hover:text-navy`}
      >
        {t('nav.currency_open')} →
      </Link>
    </div>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { locale, setLocale, supported, t } = useLanguage();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Mobile drawer and desktop dropdown are keyed by pathname, so navigating to
  // another page closes them without an extra effect.
  const [menu, setMenu] = useState({ open: false, path: pathname });
  const menuOpen = menu.open && menu.path === pathname;
  const menuBtnRef = useRef(null);
  const closeMenu = () => setMenu({ open: false, path: pathname });
  const toggleMenu = () =>
    setMenu((m) => ({ open: !(m.open && m.path === pathname), path: pathname }));

  // Desktop language and currency dropdown.
  const [picker, setPicker] = useState({ open: false, path: pathname });
  const pickerOpen = picker.open && picker.path === pathname;
  const pickerRef = useRef(null);
  const pickerBtnRef = useRef(null);
  const closePicker = () => setPicker({ open: false, path: pathname });
  const togglePicker = () =>
    setPicker((p) => ({ open: !(p.open && p.path === pathname), path: pathname }));

  const [scrolled, setScrolled] = useState(false);

  // Subtle shadow appears after the page scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close open panels when the viewport grows to desktop size.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e) => {
      if (e.matches) {
        setMenu({ open: false, path: window.location.pathname });
        setPicker({ open: false, path: window.location.pathname });
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Mobile drawer: Escape closes it, and the page behind cannot scroll.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        closeMenu();
        menuBtnRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuOpen]);

  // Desktop dropdown: Escape closes it, and a click outside closes it.
  useEffect(() => {
    if (!pickerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        closePicker();
        pickerBtnRef.current?.focus();
      }
    };
    const onDown = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        closePicker();
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickerOpen]);

  const currentLanguage = supported?.find((item) => item.code === locale);
  const langLabel = `${(currentLanguage?.code || locale || 'en').toUpperCase()} · TZS`;

  const canManage = ['admin', 'operator'].includes(user?.role);
  const userInitials = (user?.name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    try {
      await logout();
      closeMenu();
      navigate('/');
    } catch (error) {
      console.error('Unable to sign out:', error);
    }
  };

  const desktopLinkClass = ({ isActive }) =>
    `relative whitespace-nowrap px-2.5 py-2 text-sm font-medium transition-colors duration-200 after:absolute after:inset-x-2.5 after:bottom-0.5 after:h-0.5 after:origin-left after:rounded-full after:bg-teal after:transition-transform after:duration-200 after:content-[''] ${
      isActive
        ? 'text-navy after:scale-x-100'
        : 'text-ink/75 after:scale-x-0 hover:text-navy hover:after:scale-x-100'
    }`;

  const mobileLinkClass = ({ isActive }) =>
    `flex min-h-[48px] items-center rounded-input px-4 text-[15px] transition-colors duration-200 ${
      isActive
        ? 'bg-teal/10 font-semibold text-teal-dark'
        : 'font-medium text-charcoal hover:bg-ivory'
    }`;

  const desktopIconBtn =
    'flex items-center gap-2 rounded-btn px-3 py-2.5 text-sm font-medium text-ink/75 transition-colors duration-200 hover:bg-ivory hover:text-navy';

  return (
    <>
    <header
      className={`fixed inset-x-0 top-0 z-[200] h-[72px] border-b bg-white/95 backdrop-blur transition-shadow duration-200 ${
        scrolled ? 'border-line shadow-card' : 'border-line/70 shadow-none'
      }`}
    >
      <div className="mx-auto flex h-full max-w-page items-center justify-between gap-3 px-5 md:px-8">
        {/* Logo and desktop primary navigation */}
        <div className="flex min-w-0 items-center gap-2">
          <Logo />

          <nav aria-label={t('nav.main')} className="ml-5 hidden items-center gap-0.5 lg:flex">
            {LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} className={desktopLinkClass}>
                {t(link.labelKey, link.fallback)}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Desktop actions */}
        <div className="hidden items-center gap-1.5 lg:flex">
          <Link
            to="/plan"
            aria-label={t('nav.plan')}
            title={t('nav.plan')}
            className={desktopIconBtn}
          >
            <SparkleIcon />
            <span className="hidden xl:inline">{t('nav.plan')}</span>
          </Link>

          {/* Language and currency dropdown */}
          <div ref={pickerRef} className="relative">
            <button
              ref={pickerBtnRef}
              type="button"
              aria-label={t('nav.language')}
              aria-haspopup="true"
              aria-expanded={pickerOpen}
              onClick={togglePicker}
              className={`flex cursor-pointer items-center gap-1.5 rounded-btn border px-3 py-2.5 text-sm font-medium transition-colors duration-200 ${
                pickerOpen
                  ? 'border-teal bg-teal/5 text-navy'
                  : 'border-line bg-white text-ink/75 hover:border-sand-dark hover:text-navy'
              }`}
            >
              <GlobeIcon />
              <span className="hidden xl:inline">{langLabel}</span>
              <ChevronIcon open={pickerOpen} />
            </button>

            {pickerOpen && (
              <div className="absolute right-0 top-full z-[210] mt-3 w-[19rem] rounded-card border border-line bg-white p-4 shadow-card-hover">
                <LanguageCurrencyPanel
                  locale={locale}
                  supported={supported}
                  setLocale={setLocale}
                  t={t}
                  onNavigate={closePicker}
                />
                <div className="mt-3 border-t border-line pt-3">
                  <Link
                    to="/language"
                    onClick={closePicker}
                    className="text-xs font-semibold text-navy transition-colors hover:text-teal hover:underline"
                  >
                    {t('nav.language_all')}
                  </Link>
                </div>
              </div>
            )}
          </div>

          {user ? (
            <>
              <NavLink
                to="/saved"
                className={desktopLinkClass}
                title={t('nav.saved', 'Saved')}
              >
                {t('nav.saved', 'Saved')}
              </NavLink>
              <NavLink
                to="/bookings"
                className={desktopLinkClass}
                title={t('nav.bookings', 'My bookings')}
              >
                {t('nav.bookings', 'My bookings')}
              </NavLink>
              <Link
                to="/profile"
                aria-label={t('nav.profile')}
                title={t('nav.profile')}
                className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-line bg-white transition-colors duration-200 hover:border-teal"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name || t('nav.profile')}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-teal text-xs font-bold text-white">
                    {userInitials}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                aria-label={t('nav.signout')}
                title={t('nav.signout')}
                className="flex cursor-pointer items-center gap-2 rounded-btn border border-line bg-white px-3 py-2.5 text-sm font-medium text-ink/75 transition-colors duration-200 hover:border-navy/30 hover:bg-ivory hover:text-navy"
              >
                <LogoutIcon />
                <span className="hidden xl:inline">{t('nav.signout')}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/register"
                className="whitespace-nowrap rounded-btn border border-navy/25 px-4 py-2.5 text-sm font-semibold text-navy transition-colors duration-200 hover:border-navy hover:bg-ivory"
              >
                {t('nav.join')}
              </Link>

              <Link
                to="/login"
                className="whitespace-nowrap rounded-btn bg-navy px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition-colors duration-200 hover:bg-navy-dark"
              >
                {t('nav.signin')}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          ref={menuBtnRef}
          type="button"
          aria-label={menuOpen ? t('nav.menu_close') : t('nav.menu_open')}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line text-navy transition-colors duration-200 hover:bg-ivory lg:hidden"
          onClick={toggleMenu}
        >
          <Icon size={22}>
            {menuOpen ? (
              <path d="M6 6l12 12M18 6 6 18" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </Icon>
        </button>
      </div>

    </header>

    {/* Mobile navigation drawer. It sits outside the header because the header's
        backdrop blur would otherwise make it the container for fixed children. */}
    {menuOpen && (
      <div id="mobile-navigation" className="fixed inset-x-0 bottom-0 top-[72px] z-[190] lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label={t('nav.menu_close')}
            onClick={closeMenu}
            className="absolute inset-0 h-full w-full cursor-default bg-navy/35"
          />

          <div className="relative max-h-full w-full overflow-y-auto border-t border-line bg-white shadow-card-hover">
            <div className="mx-auto flex max-w-page flex-col px-5 pb-8 pt-3">
              <nav aria-label={t('nav.main')} className="flex flex-col gap-1">
                {LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={closeMenu}
                    className={mobileLinkClass}
                  >
                    {t(link.labelKey)}
                  </NavLink>
                ))}

                <Link
                  to="/plan"
                  onClick={closeMenu}
                  className="flex min-h-[48px] items-center gap-2 rounded-input px-4 text-[15px] font-medium text-charcoal transition-colors duration-200 hover:bg-ivory"
                >
                  <SparkleIcon />
                  {t('nav.plan')}
                </Link>
              </nav>

              <div className="my-4 border-t border-line" />

              <div className="px-1">
                <LanguageCurrencyPanel
                  locale={locale}
                  supported={supported}
                  setLocale={setLocale}
                  t={t}
                  onNavigate={closeMenu}
                  touch
                />
                <Link
                  to="/language"
                  onClick={closeMenu}
                  className="inline-flex min-h-[44px] items-center text-xs font-semibold text-navy transition-colors hover:text-teal hover:underline"
                >
                  {t('nav.language_all')}
                </Link>
              </div>

              <div className="my-4 border-t border-line" />

              {user ? (
                <div className="flex flex-col gap-1">
                  <Link
                    to="/saved"
                    onClick={closeMenu}
                    className="flex min-h-[48px] items-center rounded-input px-4 text-[15px] font-medium text-charcoal transition-colors duration-200 hover:bg-ivory"
                  >
                    {t('nav.saved', 'Saved')}
                  </Link>

                  <Link
                    to="/bookings"
                    onClick={closeMenu}
                    className="flex min-h-[48px] items-center rounded-input px-4 text-[15px] font-medium text-charcoal transition-colors duration-200 hover:bg-ivory"
                  >
                    {t('nav.bookings')}
                  </Link>

                  <Link
                    to="/profile"
                    onClick={closeMenu}
                    className="flex min-h-[48px] items-center rounded-input px-4 text-[15px] font-medium text-charcoal transition-colors duration-200 hover:bg-ivory"
                  >
                    {t('nav.profile')}
                  </Link>

                  {canManage && (
                    <Link
                      to="/admin"
                      onClick={closeMenu}
                      className="flex min-h-[48px] items-center rounded-input px-4 text-[15px] font-medium text-charcoal transition-colors duration-200 hover:bg-ivory"
                    >
                      {t('nav.dashboard')}
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-input px-4 text-left text-[15px] font-medium text-charcoal transition-colors duration-200 hover:bg-ivory"
                  >
                    <LogoutIcon />
                    {t('nav.signout')}
                  </button>
                </div>
              ) : (
                <div className="flex gap-3 px-1">
                  <Link
                    to="/register"
                    onClick={closeMenu}
                    className="flex min-h-[48px] flex-1 items-center justify-center rounded-btn border border-navy/25 px-4 text-sm font-semibold text-navy transition-colors duration-200 hover:border-navy hover:bg-ivory"
                  >
                    {t('nav.join')}
                  </Link>

                  <Link
                    to="/login"
                    onClick={closeMenu}
                    className="flex min-h-[48px] flex-1 items-center justify-center rounded-btn bg-navy px-4 text-sm font-semibold text-white shadow-soft transition-colors duration-200 hover:bg-navy-dark"
                  >
                    {t('nav.signin')}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
    )}
    </>
  );
}
