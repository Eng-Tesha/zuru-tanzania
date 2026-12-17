import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui.jsx';
import { useLanguage } from '../lib/i18n.jsx';

export default function LanguageSwitcher() {
  const { locale, setLocale, supported, t } = useLanguage();

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 md:px-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold md:text-4xl">{t('language.title')}</h1>
          <p className="mt-1 text-sm text-muted">
            {t('language.subtitle')}
          </p>
        </div>
        <Link to="/" className="text-sm font-semibold text-brand hover:underline">{t('language.home')}</Link>
      </div>

      <Card className="mt-8 p-5">
        <div className="space-y-3">
          {supported.map((l) => {
            const active = l.code === locale;
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => setLocale(l.code)}
                aria-pressed={active}
                className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                  active ? 'border-gp bg-gp/5' : 'border-line hover:bg-cream'
                }`}
              >
                <span className="text-xl" aria-hidden="true">{l.flag}</span>
                <span className="flex-1 text-sm font-bold text-ink">{l.label}</span>
                <span className="text-xs text-muted">{l.code.toUpperCase()}</span>
                {active && <span className="text-xs font-bold text-brand">✓ {t('language.active')}</span>}
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-xs text-muted">
          {t('language.note_api')}{' '}
          <Link to="/translations" className="font-semibold text-brand hover:underline">{t('footer.translations')}</Link>
        </p>
      </Card>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button as={Link} to="/safety" variant="outline">🛡️ Safety hub</Button>
        <Button as={Link} to="/currency" variant="outline">💱 Currency exchange</Button>
      </div>
    </div>
  );
}
