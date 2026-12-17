import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const TABS = [
  { icon: '⌂', label: 'Search All' },
  { icon: '📷', label: 'Things to Do' },
  { icon: '🛏️', label: 'Hotels' },
  { icon: '🍽️', label: 'Restaurants' },
];

const CARDS = [
  {
    title: 'Viva Tanzania',
    subtitle: 'Arusha, Tanzania',
    progress: 30,
    status: 'Draft • 30% complete',
  },
  {
    title: 'Serengeti migration',
    subtitle: 'Northern Tanzania',
    progress: 65,
    status: 'Draft • 65% complete',
  },
  {
    title: 'Zanzibar shores',
    subtitle: 'Unguja, Tanzania',
    progress: 12,
    status: 'Draft • 12% complete',
  },
];

const initialsOf = (name) =>
  (name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

export default function Dashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('Search All');

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <main className="flex-1 w-full px-6 md:px-10 lg:px-16 py-8 md:py-12 max-w-7xl mx-auto">
        <div className="flex flex-col items-center gap-6">
          {/* Top navigation header */}
          <nav className="flex items-center justify-between w-full max-w-6xl">
            <div className="flex items-center gap-2">
              <Link
                to="/"
                aria-label="Zuru Tanzania home"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#008F62]"
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6 text-white" fill="currentColor" aria-hidden="true">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15.5v-9l6 4.5-6 4.5z" />
                </svg>
              </Link>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                to="/plan"
                className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-surface hover:text-ink transition"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#E8B84B]" fill="currentColor" aria-hidden="true">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15.5v-9l6 4.5-6 4.5z" />
                </svg>
                <span className="hidden sm:inline">Plan with AI</span>
              </Link>

              <Link to="/places" className="text-sm font-semibold text-[#172B25] hover:underline">
                Discover
              </Link>

              <Link
                to="/bookings"
                className="relative flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-surface hover:text-ink transition"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#E8B84B]" fill="currentColor" aria-hidden="true">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                <span className="hidden sm:inline">Saved</span>
              </Link>

              <Link
                to="/currency"
                className="relative flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-surface hover:text-ink transition"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#008F62]" fill="currentColor" aria-hidden="true">
                  <path d="M3 21h18M4 21V10M7 21V6.5M12 21V6.5M16 21V13M20 21V5M4 7.5h.01M12 7.5h.01M20 13h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span className="hidden sm:inline">Wallet</span>
                <span className="inline-flex items-center rounded-full bg-[#008F62] px-2 py-0.5 text-[10px] font-bold text-white">
                  NEW
                </span>
              </Link>

              {user ? (
                <Link
                  to="/profile"
                  aria-label="User profile"
                  className="flex items-center justify-center rounded-full border border-line bg-white transition hover:bg-surface"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name || 'User profile'}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#008F62] text-sm font-bold text-white">
                      {initialsOf(user.name)}
                    </span>
                  )}
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-surface hover:text-ink transition"
                >
                  Sign in
                </Link>
              )}
            </div>
          </nav>

          {/* Where to? heading */}
          <div className="text-center">
            <h1 className="font-display text-4xl md:text-6xl font-extrabold tracking-tight text-[#172B25]">
              Where to?
            </h1>
            <p className="text-[#5A5A55] mt-2 text-lg">
              Plans · places · experiences across Tanzania
            </p>
          </div>

          {/* Search section */}
          <section className="w-full max-w-6xl rounded-3xl border border-line bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-1">
              {TABS.map((tab) => (
                <button
                  key={tab.label}
                  type="button"
                  aria-current={activeTab === tab.label ? 'page' : undefined}
                  onClick={() => setActiveTab(tab.label)}
                  className={`flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold transition ${
                    activeTab === tab.label
                      ? 'bg-[#172B25] text-white'
                      : 'text-[#5A5A55] hover:bg-white hover:text-ink'
                  }`}
                >
                  <span className={activeTab === tab.label ? 'text-[#E8B84B]' : 'text-[#5A5A55]'}>
                    {tab.icon}
                  </span>
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-4">
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-sm">
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#5A5A55]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  type="text"
                  placeholder="Places to go, things to do, hotels..."
                  className="w-full bg-transparent text-sm text-[#5A5A55] placeholder:font-display placeholder:text-[#5A5A55] outline-none"
                />
                <Link to="/plan" className="text-sm font-semibold text-[#1A5C38]">
                  Ask AI
                </Link>
                <Button as={Link} to="/places" variant="primary" className="!px-7 !py-3 !text-sm font-bold">
                  Search
                </Button>
              </div>
            </div>
          </section>

          {/* What's next for you section */}
          <section className="w-full max-w-6xl">
            <div className="flex items-center gap-2 mb-4">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#172B25]" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 7v5l3 2" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <h2 className="font-display text-2xl font-bold text-[#172B25]">
                What&apos;s next for you
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {CARDS.map((card) => (
                <div
                  key={card.title}
                  className="flex flex-col rounded-2xl border border-line bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-base font-bold text-[#172B25]">
                        {card.title}
                      </h3>
                      <p className="text-sm text-[#5A5A55]">{card.subtitle}</p>
                      <div className="mt-2 h-2 rounded-full bg-[#E0DCD3]">
                        <div
                          className="h-2 rounded-full bg-[#008F62]"
                          style={{ width: `${card.progress}%` }}
                        />
                      </div>
                      <p className="mt-2 text-sm font-semibold text-[#008F62]">
                        {card.status}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
