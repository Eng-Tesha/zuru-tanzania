import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';
import { useLanguage } from '../lib/i18n.jsx';
import { HotelCard } from './Home.jsx';

// Stays directory: hotels, lodges, resorts, camps... Reads GET /api/hotels.
export default function Hotels() {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState(() => searchParams.get('q') || '');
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

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((h) => (
          <HotelCard key={h.id} h={h} />
        ))}
      </div>
    </main>
  );
}
