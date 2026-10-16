import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { Button, Input, Select, Card, Badge, EmptyState, PageLoader } from '../components/ui.jsx';
import translationsImg from '../assets/translations.svg?url';

const translationsBanner = {
  src: translationsImg,
  alt: 'Translations editor for English, Swahili, French and German',
  label: 'Translations',
  caption: 'A wiki-style collection of app strings in multiple languages. Add or edit translations, or switch the view to another language.',
};

const SUPPORTED = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'sw', label: 'Swahili', flag: '🇨🇩' },
  { code: 'fr', label: 'French', flag: '🇫🇷' },
  { code: 'de', label: 'German', flag: '🇩🇪' },
];

export default function Translations() {
  const [phrases, setPhrases] = useState({});
  const [locale, setLocale] = useState('en');
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/ai/phrases').then((r) => {
      const m = r.data || {};
      const base = m[locale] || {};
      setPhrases(m);
      setKey(prev => prev);
    }).catch(() => setPhrases({}));
  }, [locale]);

  const hasKey = (k) => phrases?.[locale]?.[k] !== undefined;

  const listRows = () => Object.keys(phrases?.[locale] || {}).map((k) => ({ key: k, value: phrases[locale][k] }));

  const saveKey = async (e) => {
    e.preventDefault();
    if (!key.trim() || !value.trim()) return;
    setBusy(true);
    setMsg('');
    try {
      await api.post('/ai/phrases', { key: key.trim(), locale, value: value.trim() });
      setPhrases((p) => ({
        ...p,
        [locale]: { ...p?.[locale], [key.trim()]: value.trim() },
      }));
      setKey('');
      setValue('');
      setMsg('Saved.');
    } catch {
      setMsg('Save failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <section className="px-6 md:px-14 pt-14 pb-10">
        <div className="max-w-4xl mx-auto">
          <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">Translations</h1>
          <div className="relative rounded-2xl overflow-hidden bg-[#0f172a] shadow-sm">
            <img src={translationsBanner.src} alt={translationsBanner.alt} className="w-full h-[280px] object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-[#0f172a]/70 to-transparent" />
            <div className="absolute inset-0 px-6 md:px-14 pt-16 pb-8 text-white">
              <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">{translationsBanner.label}</h1>
              <p className="text-sm text-muted mb-8 max-w-2xl">{translationsBanner.caption}</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <h2 className="font-display font-semibold text-xl mb-4">Add or edit a translation</h2>
              <form onSubmit={saveKey} className="space-y-3">
                <Select label="Locale" value={locale} onChange={(e) => setLocale(e.target.value)}>
                  {SUPPORTED.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.label}</option>)}
                </Select>
                <Input
                  label="Key"
                  placeholder="e.g. menu.destinations"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  disabled={!phrases?.[locale]}
                />
                <Input
                  label="Value"
                  placeholder="Translation in the selected language"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  disabled={!phrases?.[locale]}
                />
                <Button type="submit" disabled={busy || !phrases?.[locale]}>{busy ? 'Saving…' : 'Save'}</Button>
                {msg && <div className="text-sm text-emerald-700">{msg}</div>}
              </form>
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-semibold text-xl">Current locale: {SUPPORTED.find((l) => l.code === locale)?.flag} {SUPPORTED.find((l) => l.code === locale)?.label}</h2>
                <Button variant="outline" size="sm" onClick={() => setLocale('en')}>Change</Button>
              </div>
              {!phrases ? <PageLoader /> : (
                <div className="max-h-80 overflow-auto space-y-2 pr-2">
                  {listRows().map(({ key: k, value }) => (
                    <div key={k} className="flex items-center justify-between border border-line rounded-xl px-3 py-2">
                      <code className="text-xs text-muted max-w-[40%] truncate">{k}</code>
                      <span className="text-sm text-ink truncate">{value}</span>
                    </div>
                  ))}
                  {listRows().length === 0 && <p className="text-sm text-muted">No translations yet for this language.</p>}
                </div>
              )}
            </Card>
          </div>

          <div className="mt-8 text-center">
            <Button as={Link} to="/safety" variant="outline">
              🛡️ Safety hub
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
