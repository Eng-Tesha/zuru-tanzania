import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';
import { useLanguage } from '../lib/i18n.jsx';

// Stays directory: hotels, lodges, resorts, camps... Reads GET /api/hotels.
export default function Hotels() {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api
      .get('/hotels', { params: q ? { q } : {} })
      .then(({ data }) => { if (alive) setItems(data.data || []); })
      .catch((err) => { if (alive) setError(apiErrorMessage(err, t('hotels.load_error'))); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, t]);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link to="/" className="text-sm font-medium text-green-700 hover:underline">
          {t('common.back_home')}
        </Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-gray-900">{t('hotels.title')}</h1>
        <p className="mt-3 max-w-2xl text-gray-600">
          {t('hotels.subtitle')}
        </p>
        <input
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setLoading(true); setError(''); }}
          placeholder={t('hotels.search_placeholder')}
          className="mt-4 w-full max-w-md rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600"
        />
      </div>

      {loading && <p className="text-gray-500">{t('hotels.loading')}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="text-gray-500">{q ? `${t('hotels.empty_for')} “${q}”.` : t('hotels.empty')}</p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((h) => (
          <article key={h.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-semibold text-gray-900">{h.name}</h2>
              {h.stars ? (
                <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                  {'★'.repeat(h.stars)}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-gray-500">
              {[h.city, h.region].filter(Boolean).join(', ')}
            </p>
            {h.description && (
              <p className="mt-2 line-clamp-2 text-sm text-gray-600">{h.description}</p>
            )}
            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-green-700">
                {h.pricePerNightTzs
                  ? `TSh ${Number(h.pricePerNightTzs).toLocaleString()} ${t('hotels.per_night')}`
                  : t('hotels.price_on_request')}
              </span>
              {h.guestRating ? (
                <span className="text-sm text-gray-600">★ {Number(h.guestRating).toFixed(1)}</span>
              ) : null}
            </div>
            <span className="mt-1 block text-xs capitalize text-gray-400">{h.category}</span>
          </article>
        ))}
      </div>
    </main>
  );
}
