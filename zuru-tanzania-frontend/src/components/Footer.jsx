import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const YEAR = new Date().getFullYear();

// Only links to pages that exist in App.jsx.
const COLUMNS = [
  {
    title: 'Explore',
    items: [
      ['Destinations', '/destinations'],
      ['Places to see', '/places'],
      ['Things to do', '/tours'],
      ['Map of Tanzania', '/map'],
      ['Plan with AI', '/plan'],
    ],
  },
  {
    title: 'Book your trip',
    items: [
      ['Flights', '/flights'],
      ['Stays & lodges', '/stays'],
      ['Restaurants', '/restaurants'],
      ['Public transport', '/transport'],
      ['Currency exchange', '/currency'],
      ['Hospitals & health', '/hospitals'],
    ],
  },
  {
    title: 'Travel smart',
    items: [
      ['Safety hub', '/safety'],
      ['Offline mode', '/offline'],
      ['Language and currency', '/language'],
      ['Translations', '/translations'],
    ],
  },
  {
    title: 'Account',
    items: [
      ['Sign in', '/login'],
      ['Create account', '/register'],
      ['My bookings', '/bookings'],
    ],
  },
];

export default function Footer() {
  const { locale } = useLanguage();
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto max-w-page px-5 py-12 md:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.3fr_repeat(4,1fr)]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              Discover. Plan. Experience Tanzania. Your all-in-one travel companion for an
              unforgettable East African journey.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="mb-3 text-sm font-bold text-ink">{col.title}</h3>
              <ul className="space-y-2.5">
                {col.items.map(([label, to]) => (
                  <li key={to}>
                    <Link to={to} className="text-sm text-muted transition-colors hover:text-brand hover:underline">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          <span className="text-xs text-muted">
            © {YEAR} Zuru Tanzania. All rights reserved.
          </span>
          <Link to="/language" className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-white/60">
            {locale.toUpperCase()} · TZS
          </Link>
        </div>
      </div>
    </footer>
  );
}