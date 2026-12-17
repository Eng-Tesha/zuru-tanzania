import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const YEAR = new Date().getFullYear();

// Only links to pages that exist in App.jsx.
const COLUMNS = [
  {
    titleKey: 'footer.explore',
    items: [
      ['footer.destinations', '/destinations'],
      ['footer.places', '/places'],
      ['footer.things_to_do', '/tours'],
      ['footer.map', '/map'],
      ['footer.plan', '/plan'],
    ],
  },
  {
    titleKey: 'footer.book',
    items: [
      ['footer.flights', '/flights'],
      ['footer.stays', '/stays'],
      ['footer.restaurants', '/restaurants'],
      ['footer.transport', '/transport'],
      ['footer.currency', '/currency'],
      ['footer.hospitals', '/hospitals'],
    ],
  },
  {
    titleKey: 'footer.smart',
    items: [
      ['footer.safety', '/safety'],
      ['footer.offline', '/offline'],
      ['footer.language', '/language'],
      ['footer.translations', '/translations'],
    ],
  },
  {
    titleKey: 'footer.account',
    items: [
      ['footer.signin', '/login'],
      ['footer.signup', '/register'],
      ['footer.bookings', '/bookings'],
    ],
  },
];

export default function Footer() {
  const { locale, t } = useLanguage();
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto max-w-page px-5 py-12 md:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.3fr_repeat(4,1fr)]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              {t('footer.tagline')}
            </p>
          </div>

          {COLUMNS.map((col) => {
            const title = t(col.titleKey);
            return (
              <nav key={col.titleKey} aria-label={title}>
                <h3 className="mb-3 text-sm font-bold text-ink">{title}</h3>
                <ul className="space-y-2.5">
                  {col.items.map(([labelKey, to]) => (
                    <li key={to}>
                      <Link to={to} className="text-sm text-muted transition-colors hover:text-brand hover:underline">
                        {t(labelKey)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          <span className="text-xs text-muted">
            © {YEAR} Zuru Tanzania. {t('footer.rights')}
          </span>
          <Link to="/language" className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-white/60">
            {locale.toUpperCase()} · TZS
          </Link>
        </div>
      </div>
    </footer>
  );
}