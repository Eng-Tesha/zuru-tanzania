import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';
import { useLanguage } from '../lib/i18n.jsx';

// Public transport directory: dala-dala, BRT, ferries, trains. GET /api/transport.
export default function Transport() {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api
      .get('/transport', { params: q ? { q } : {} })
      .then(({ data }) => { if (alive) setItems(data.data || []); })
      .catch((err) => { if (alive) setError(apiErrorMessage(err, t('transport.load_error'))); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, t]);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link to="/" className="text-sm font-medium text-green-700 hover:underline">
          {t('common.back_home')}
        </Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-gray-900">{t('transport.title')}</h1>
        <p className="mt-3 max-w-2xl text-gray-600">
          {t('transport.subtitle')}
        </p>
        <input
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setLoading(true); setError(''); }}
          placeholder={t('transport.search_placeholder')}
          className="mt-4 w-full max-w-md rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600"
        />
      </div>

      {loading && <p className="text-gray-500">{t('transport.loading')}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="text-gray-500">{q ? `${t('transport.empty_for')} “${q}”.` : t('transport.empty')}</p>
      )}

      <div className="space-y-4">
        {items.map((tr) => (
          <article
            key={tr.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
          >
            <div>
              <h2 className="text-lg font-semibold text-gray-900">{tr.route}</h2>
              <p className="mt-1 text-sm text-gray-500">
                {tr.origin} → {tr.destination}
                {tr.operator ? ` · ${tr.operator}` : ''}
              </p>
              {tr.frequency && <p className="mt-1 text-xs text-gray-400">{tr.frequency}</p>}
            </div>
            <div className="text-right">
              <span className="block text-sm font-semibold text-green-700">
                {tr.pricePerPerson
                  ? `TSh ${Number(tr.pricePerPerson).toLocaleString()}`
                  : t('transport.fare_na')}
              </span>
              <span className="mt-1 inline-block rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium capitalize text-gray-600">
                {t(`transport.type_${tr.transitType}`, tr.transitType)}
              </span>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
