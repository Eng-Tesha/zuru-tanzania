import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';
import { useLanguage } from '../lib/i18n.jsx';

// Currency exchange rates + quick TZS converter. Reads GET /api/currency and
// GET /api/currency/convert?from=TZS&to=<code>&amount=<tzs>.
export default function Currency() {
  const { t } = useLanguage();
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [amount, setAmount] = useState('100');
  const [code, setCode] = useState('USD');
  // Last conversion result tagged with the query it answered.
  const [conv, setConv] = useState({ key: null, value: null, error: '' });

  useEffect(() => {
    let alive = true;
    api
      .get('/currency')
      .then(({ data }) => { if (alive) setRates(data.data || []); })
      .catch((err) => { if (alive) setError(apiErrorMessage(err, t('currency.load_error'))); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [t]);

  const selected = rates.find((r) => r.code === code);
  const tzs = Number(String(amount).replace(/,/g, '')) || 0;
  const queryKey = selected && tzs > 0 ? `${code}:${tzs}` : null;
  const hasResult = queryKey === null || conv.key === queryKey;
  const converting = queryKey !== null && !hasResult;
  const converted = queryKey === null
    ? (selected ? 0 : null)
    : (hasResult ? conv.value : null);
  const convertError = hasResult ? conv.error : '';

  useEffect(() => {
    if (!selected || tzs <= 0) return undefined;
    let alive = true;
    const key = `${code}:${tzs}`;
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/currency/convert', {
          params: { from: 'TZS', to: code, amount: tzs },
        });
        if (alive) setConv({ key, value: data?.data?.result ?? null, error: '' });
      } catch {
        if (!alive) return;
        // Fall back to the snapshot rate from GET /currency: 1 TZS -> perTzs.
        if (selected.perTzs != null) {
          setConv({
            key,
            value: Math.round(tzs * selected.perTzs * 100) / 100,
            error: t('currency.snapshot_note'),
          });
        } else {
          setConv({ key, value: null, error: '' });
        }
      }
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [amount, code, selected, tzs, t]);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link to="/" className="text-sm font-medium text-green-700 hover:underline">
          {t('currency.back_home')}
        </Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-gray-900">{t('currency.title')}</h1>
        <p className="mt-3 max-w-2xl text-gray-600">
          {t('currency.subtitle')}
        </p>
      </div>

      <section className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-gray-900">{t('currency.convert_title')}</h2>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <label className="block">
            <span className="block text-sm font-medium text-gray-700">{t('currency.amount')}</span>
            <input
              type="number"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1 w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600"
            />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-gray-700">{t('currency.to')}</span>
            <select
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600"
            >
              {rates
                .filter((r) => r.code !== 'TZS')
                .map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.code} — {r.label}
                  </option>
                ))}
            </select>
          </label>
          <p className="pb-2 text-lg font-semibold text-green-700">
            {converting
              ? t('currency.converting')
              : converted === null
                ? '—'
                : `${Number(converted).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${code}`}
          </p>
        </div>
        {convertError && <p className="mt-2 text-xs text-amber-600">{convertError}</p>}
      </section>

      {loading && <p className="text-gray-500">{t('currency.loading')}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {rates.map((r) => (
          <article key={r.code} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-900">{r.code}</span>
              <span className="text-sm text-gray-400">{r.symbol}</span>
            </div>
            <p className="mt-1 text-sm text-gray-500">{r.label}</p>
            <p className="mt-2 text-lg font-semibold text-green-700">
              {r.tzsPerUnit ? `1 ${r.code} ≈ ${r.tzsPerUnit.toLocaleString()} TSh` : '—'}
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}
