import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Logo from './Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const LINKS = [
  { to: '/places', label: 'Places' },
  { to: '/tours', label: 'Things to do' },
  { to: '/stays', label: 'Stays' },
  { to: '/restaurants', label: 'Restaurants' },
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

const WalletIcon = () => (
  <Icon>
    <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
    <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
    <path d="M18 12a3 3 0 0 0 0 6h3a3 3 0 0 0 0-6h-3z" />
  </Icon>
);

export default function Navbar() {
  const { user, logout } = useAuth();

  // i18n.jsx exposes locale and setLocale, not language and setLanguage.
  const { locale, supported } = useLanguage();

  const navigate = useNavigate();
  const { pathname } = useLocation();

  // The mobile menu is keyed by pathname, so navigating to another page closes it.
  const [menu, setMenu] = useState({ open: false, path: pathname });
  const menuOpen = menu.open && menu.path === pathname;
  const toggleMenu = () => setMenu((m) => ({ open: !(m.open && m.path === pathname), path: pathname }));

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
      setMenu({ open: false, path: pathname });
      navigate('/');
    } catch (error) {
      console.error('Unable to sign out:', error);
    }
  };

  const navLinkClass = ({ isActive }) =>
    `rounded-full px-3.5 py-2.5 text-sm font-semibold transition-colors ${
      isActive ? 'bg-surface text-ink' : 'text-ink/75 hover:bg-surface hover:text-ink'
    }`;

  const mobileLinkClass = ({ isActive }) =>
    `rounded-full px-4 py-3 text-sm font-semibold transition-colors ${
      isActive ? 'bg-surface text-ink' : 'text-ink/75 hover:bg-surface hover:text-ink'
    }`;

  return (
    <nav className="fixed inset-x-0 top-0 z-[200] h-[72px] border-b border-line bg-white">
      <div className="mx-auto flex h-full max-w-page items-center justify-between px-5 md:px-8">
        {/* Logo and desktop primary navigation */}
        <div className="flex min-w-0 items-center gap-2">
          <Logo />

          <div className="ml-4 hidden items-center gap-1 lg:flex">
            {LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} className={navLinkClass}>
                {link.label}
              </NavLink>
            ))}
          </div>
        </div>

        {/* Desktop actions */}
        <div className="hidden items-center gap-2 lg:flex">
          <Link
            to="/plan"
            aria-label="Plan with AI"
            className="flex items-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold text-ink/75 transition-colors hover:bg-surface hover:text-ink"
          >
            <SparkleIcon />
            <span className="hidden xl:inline">Plan with AI</span>
          </Link>

          <Link
            to="/currency"
            aria-label="Wallet"
            className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-2.5 text-sm font-semibold text-ink/75 transition-colors hover:bg-surface hover:text-ink"
          >
            <WalletIcon />
            <span className="hidden xl:inline">Wallet</span>
            <span className="inline-flex items-center rounded-full bg-[#008F62] px-2 py-0.5 text-[10px] font-bold text-white">
              NEW
            </span>
          </Link>

          <Link
            to="/language"
            aria-label="Language and currency"
            className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-2.5 text-sm font-semibold text-ink/75 transition-colors hover:bg-surface hover:text-ink"
          >
            <GlobeIcon />
            <span className="hidden xl:inline">{langLabel}</span>
          </Link>

          {user ? (
            <Link
              to="/profile"
              aria-label="User profile"
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-line bg-white text-[#172B25] transition-colors hover:bg-surface"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name || 'User profile'}
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#008F62] text-xs font-bold text-white">
                  {userInitials}
                </span>
              )}
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="rounded-full border border-line px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-surface"
              >
                Join Zuru
              </Link>

              <Link
                to="/login"
                className="rounded-full bg-[#172B25] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#008F62]"
              >
                Sign in
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-surface lg:hidden"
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

      {/* Mobile navigation */}
      {menuOpen && (
        <div
          id="mobile-navigation"
          className="absolute inset-x-0 top-[72px] max-h-[calc(100vh-72px)] overflow-y-auto border-t border-line bg-white shadow-card-hover lg:hidden"
        >
          <div className="mx-auto flex max-w-page flex-col gap-1 px-5 py-5">
            {LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} className={mobileLinkClass}>
                {link.label}
              </NavLink>
            ))}

            <Link
              to="/plan"
              className="rounded-full px-4 py-3 text-sm font-semibold text-ink/75 transition-colors hover:bg-surface"
            >
              <span className="inline-flex items-center gap-2">
                <SparkleIcon />
                Plan with AI
              </span>
            </Link>

            <Link
              to="/currency"
              className="rounded-full px-4 py-3 text-sm font-semibold text-ink/75 transition-colors hover:bg-surface"
            >
              <span className="inline-flex items-center gap-2">
                <WalletIcon />
                Wallet
                <span className="rounded-full bg-[#008F62] px-2 py-0.5 text-[10px] font-bold text-white">
                  NEW
                </span>
              </span>
            </Link>

            <Link
              to="/language"
              className="flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-ink/75 transition-colors hover:bg-surface"
            >
              <GlobeIcon />
              {langLabel}
            </Link>

            <div className="my-3 border-t border-line" />

            {user ? (
              <>
                <Link
                  to="/bookings"
                  className="rounded-full px-4 py-3 text-sm font-semibold transition-colors hover:bg-surface"
                >
                  My bookings
                </Link>

                <Link
                  to="/profile"
                  className="rounded-full px-4 py-3 text-sm font-semibold transition-colors hover:bg-surface"
                >
                  Profile
                </Link>

                {canManage && (
                  <Link
                    to="/admin"
                    className="rounded-full px-4 py-3 text-sm font-semibold transition-colors hover:bg-surface"
                  >
                    Dashboard
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="cursor-pointer rounded-full px-4 py-3 text-left text-sm font-semibold transition-colors hover:bg-surface"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="mt-2 flex gap-2">
                <Link
                  to="/register"
                  className="flex-1 rounded-full border border-line px-4 py-3 text-center text-sm font-bold text-ink"
                >
                  Join Zuru
                </Link>

                <Link
                  to="/login"
                  className="flex-1 rounded-full bg-[#172B25] px-4 py-3 text-center text-sm font-bold text-white"
                >
                  Sign in
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}