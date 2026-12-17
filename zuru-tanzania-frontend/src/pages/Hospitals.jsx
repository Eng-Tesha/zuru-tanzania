import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';
import { useLanguage } from '../lib/i18n.jsx';

// Health directory: hospitals, clinics, pharmacies. Reads GET /api/hospitals.
export default function Hospitals() {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const params = {};
    if (q) params.q = q;
    if (emergencyOnly) params.emergency = 'true';
    api
      .get('/hospitals', { params })
      .then(({ data }) => { if (alive) setItems(data.data || []); })
      .catch((err) => { if (alive) setError(apiErrorMessage(err, t('hospitals.load_error'))); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, emergencyOnly, t]);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link to="/" className="text-sm font-medium text-green-700 hover:underline">
          {t('common.back_home')}
        </Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-gray-900">{t('hospitals.title')}</h1>
        <p className="mt-3 max-w-2xl text-gray-600">
          {t('hospitals.subtitle')}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={q}
            onChange={(e) => { setQ(e.target.value); setLoading(true); setError(''); }}
            placeholder={t('hospitals.search_placeholder')}
            className="w-full max-w-md rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600"
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={emergencyOnly}
              onChange={(e) => { setEmergencyOnly(e.target.checked); setLoading(true); setError(''); }}
              className="h-4 w-4 rounded border-gray-300 text-green-700 focus:ring-green-600"
            />
            {t('hospitals.emergency_only')}
          </label>
        </div>
      </div>

      {loading && <p className="text-gray-500">{t('hospitals.loading')}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="text-gray-500">{q ? `${t('hospitals.empty_for')} “${q}”.` : t('hospitals.empty')}</p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((h) => (
          <article key={h.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-semibold text-gray-900">{h.name}</h2>
              {h.isEmergency && (
                <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                  {t('hospitals.emergency')}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm capitalize text-gray-500">
              {[h.type, h.city].filter(Boolean).join(' · ')}
            </p>
            {h.address && <p className="mt-1 text-sm text-gray-600">{h.address}</p>}
            {h.specialities?.length > 0 && (
              <p className="mt-2 text-sm text-gray-600">{h.specialities.join(', ')}</p>
            )}
            <div className="mt-4 flex items-center justify-between">
              {h.phone ? (
                <a href={`tel:${h.phone}`} className="text-sm font-medium text-green-700 hover:underline">
                  {h.phone}
                </a>
              ) : (
                <span />
              )}
              {h.rating ? (
                <span className="text-sm text-gray-600">★ {Number(h.rating).toFixed(1)}</span>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
