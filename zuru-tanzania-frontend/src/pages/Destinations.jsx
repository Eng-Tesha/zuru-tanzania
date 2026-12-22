import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DestCard } from './Home.jsx';
import api from '../api/client';
import { PageLoader, EmptyState, Input } from '../components/ui.jsx';
import { useLanguage } from '../lib/i18n.jsx';

export default function Destinations() {
  const { t } = useLanguage();
  const [destinations, setDestinations] = useState(null);
  const [regions, setRegions] = useState([]);
  const [region, setRegion] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');

  // Debounce the search box so typing does not fire a request per keystroke.
  // Skip the first run so the mount fetch is not reset to null.
  useEffect(() => {
    const next = q.trim();
    if (next === debouncedQ) return undefined;
    const timer = setTimeout(() => {
      setDebouncedQ(next);
      setDestinations(null);
    }, 300);
    return () => clearTimeout(timer);
  }, [q, debouncedQ]);

  useEffect(() => {
    let alive = true;
    api.get('/destinations/regions')
      .then((r) => { if (alive) setRegions(r.data?.data || []); })
      .catch(() => { if (alive) setRegions([]); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    api.get('/destinations', {
      params: { limit: 60, q: debouncedQ || undefined, region: region || undefined },
    })
      .then((r) => { if (alive) setDestinations(r.data?.data || []); })
      .catch(() => { if (alive) setDestinations([]); });
    return () => { alive = false; };
  }, [debouncedQ, region]);

  return (
    <div className="px-6 md:px-14 py-12 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-3xl md:text-4xl">{t('destinations.title')}</h1>
          <p className="text-sm text-muted mt-1">{t('destinations.subtitle')}</p>
        </div>
        <Link to="/" className="text-sm font-semibold text-gp hover:underline">{t('destinations.home')}</Link>
      </div>

      <div className="flex flex-wrap gap-3 mt-6 items-end">
        <div className="w-64">
          <Input
            label={t('destinations.search')}
            placeholder={t('destinations.search_placeholder')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="w-44">
          <select
            className="w-full border border-line rounded-xl px-3.5 py-2.5 text-sm bg-white outline-none focus:border-gp"
            value={region}
            onChange={(e) => { setRegion(e.target.value); setDestinations(null); }}
          >
            <option value="">{t('destinations.all_regions')}</option>
            {regions.map((r) => (
              <option key={r.region} value={r.region}>{r.region} ({r.count})</option>
            ))}
          </select>
        </div>
      </div>

      {destinations === null ? (
        <PageLoader />
      ) : destinations.length === 0 ? (
        <EmptyState title={t('destinations.empty_title')} hint={t('destinations.empty_hint')} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 mt-8">
          {destinations.map((d) => (
            <DestCard key={d.id} d={d} />
          ))}
        </div>
      )}
    </div>
  );
}
