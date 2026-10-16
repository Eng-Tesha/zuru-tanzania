import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';

// Dining directory. Reads GET /api/restaurants.
export default function Restaurants() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    api
      .get('/restaurants', { params: q ? { q } : {} })
      .then(({ data }) => { if (alive) setItems(data.data || []); })
      .catch((err) => { if (alive) setError(apiErrorMessage(err, 'Could not load restaurants')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q]);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link to="/" className="text-sm font-medium text-green-700 hover:underline">
          ← Back to Home
        </Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-gray-900">Restaurants & Dining</h1>
        <p className="mt-3 max-w-2xl text-gray-600">
          Find local kitchens, cafés and fine dining across Tanzania.
        </p>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search restaurants, cuisine or city…"
          className="mt-4 w-full max-w-md rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600"
        />
      </div>

      {loading && <p className="text-gray-500">Loading restaurants…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="text-gray-500">No restaurants found{q ? ` for “${q}”` : ''}.</p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((r) => (
          <article key={r.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-semibold text-gray-900">{r.name}</h2>
              {r.priceLevel ? (
                <span className="shrink-0 text-sm font-medium text-gray-500">
                  {'$'.repeat(r.priceLevel)}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-gray-500">
              {[r.city, r.region].filter(Boolean).join(', ')}
            </p>
            {r.cuisine && (
              <span className="mt-2 inline-block rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
                {r.cuisine}
              </span>
            )}
            {r.description && (
              <p className="mt-2 line-clamp-2 text-sm text-gray-600">{r.description}</p>
            )}
            <div className="mt-4 flex items-center justify-between">
              {r.rating ? (
                <span className="text-sm text-gray-600">★ {Number(r.rating).toFixed(1)}</span>
              ) : (
                <span />
              )}
              <span className="text-xs text-green-700">{r.isOpenNow ? 'Open now' : 'Check hours'}</span>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
