import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../lib/i18n.jsx';
import { Button, Input, Select, Card, Alert, PageLoader } from '../components/ui.jsx';
import translationsImg from '../assets/translations.svg?url';

const SUPPORTED = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'sw', label: 'Swahili', flag: '🇹🇿' },
  { code: 'fr', label: 'French', flag: '🇫🇷' },
  { code: 'de', label: 'German', flag: '🇩🇪' },
];

export default function Translations() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const isAdmin = user?.role === 'admin';
  const [phrases, setPhrases] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [locale, setLocale] = useState('en');
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    let alive = true;
    api
      .get('/ai/phrases')
      .then((r) => {
        if (alive) setPhrases(r.data?.data || {});
      })
      .catch((err) => {
        if (!alive) return;
        setPhrases({});
        setLoadError(apiErrorMessage(err, t('translations.load_error')));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [t]);

  const current = SUPPORTED.find((l) => l.code === locale);
  const rows = Object.entries(phrases?.[locale] || {}).map(([k, v]) => ({ key: k, value: v }));

  const saveKey = async (e) => {
    e.preventDefault();
    if (!key.trim() || !value.trim()) return;
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/ai/phrases', { key: key.trim(), locale, value: value.trim() });
      const saved = res.data?.data || { key: key.trim(), locale, value: value.trim() };
      setPhrases((p) => ({
        ...p,
        [saved.locale]: { ...(p?.[saved.locale] || {}), [saved.key]: saved.value },
      }));
      setKey('');
      setValue('');
      setMsg({ type: 'success', text: t('translations.saved') });
    } catch (err) {
      setMsg({ type: 'error', text: apiErrorMessage(err, t('translations.save_failed')) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <section className="px-6 md:px-14 pt-14 pb-10">
        <div className="max-w-4xl mx-auto">
          <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">{t('translations.title')}</h1>
          <div className="relative rounded-2xl overflow-hidden bg-[#0f172a] shadow-sm">
            <img src={translationsImg} alt={t('translations.banner_alt')} className="w-full h-[280px] object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-[#0f172a]/70 to-transparent" />
            <div className="absolute inset-0 px-6 md:px-14 pt-16 pb-8 text-white">
              <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">{t('translations.title')}</h1>
              <p className="text-sm text-muted mb-8 max-w-2xl">{t('translations.banner_caption')}</p>
            </div>
          </div>

          <div className={`grid gap-6 ${isAdmin ? 'md:grid-cols-2' : ''}`}>
            {isAdmin && (
              <Card>
                <h2 className="font-display font-semibold text-xl mb-4">{t('translations.add_edit')}</h2>
                <form onSubmit={saveKey} className="space-y-3">
                  <p className="text-sm text-muted">
                    {t('translations.editing')} {current?.flag} {current?.label}
                  </p>
                  <Input
                    label={t('translations.key')}
                    placeholder={t('translations.key_placeholder')}
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                  />
                  <Input
                    label={t('translations.value')}
                    placeholder={t('translations.value_placeholder')}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                  <Button type="submit" disabled={busy}>{busy ? t('translations.saving') : t('translations.save')}</Button>
                  {msg.text && <Alert tone={msg.type === 'success' ? 'success' : 'error'}>{msg.text}</Alert>}
                </form>
              </Card>
            )}

            <Card>
              <div className="mb-4 space-y-3">
                <h2 className="font-display font-semibold text-xl">{t('translations.title')}</h2>
                <Select label={t('translations.locale')} value={locale} onChange={(e) => setLocale(e.target.value)}>
                  {SUPPORTED.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.label}</option>)}
                </Select>
              </div>
              {loadError && <div className="mb-3"><Alert>{loadError}</Alert></div>}
              {loading ? <PageLoader /> : (
                <div className="max-h-80 overflow-auto space-y-2 pr-2">
                  {rows.map(({ key: k, value: v }) => (
                    <div key={k} className="flex items-center justify-between border border-line rounded-xl px-3 py-2">
                      <code className="text-xs text-muted max-w-[40%] truncate">{k}</code>
                      <span className="text-sm text-ink truncate">{v}</span>
                    </div>
                  ))}
                  {rows.length === 0 && <p className="text-sm text-muted">{t('translations.empty')}</p>}
                </div>
              )}
            </Card>
          </div>

          <div className="mt-8 text-center">
            <Button as={Link} to="/safety" variant="outline">
              {t('common.safety_hub')}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
