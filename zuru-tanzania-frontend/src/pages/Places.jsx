import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { PageLoader, EmptyState, Input, Select, Badge } from '../components/ui.jsx';
import { placeImage } from '../data/image.js';
import { useLanguage } from '../lib/i18n.jsx';

const TYPES = [
  { value: '', labelKey: 'places.all' },
  { value: 'national_park', labelKey: 'places.type_national_park' },
  { value: 'historic_site', labelKey: 'places.type_historic_site' },
  { value: 'beach', labelKey: 'places.type_beach' },
  { value: 'attraction', labelKey: 'places.type_attraction' },
  { value: 'museum', labelKey: 'places.type_museum' },
];

const PAGE_SIZE = 12;

const TONE = {
  national_park: 'success',
  historic_site: 'neutral',
  beach: 'gold',
  attraction: 'accent',
  museum: 'info',
};

function PlaceCard({ p }) {
  const { t } = useLanguage();
  const img = placeImage(p, 800);
  return (
    <Link
      to={`/places/${p.slug}`}
      className="group relative block rounded-2xl overflow-hidden shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300 h-full"
    >
      <img
        src={img}
        alt={p.name}
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
      <div className="absolute inset-0 flex flex-col justify-end p-4">
        <div className="flex items-center gap-2 mb-1">
          <Badge tone={TONE[p.placeType] || 'neutral'}>
            {t(`places.type_${p.placeType}`, p.placeType.replace(/_/g, ' '))}
          </Badge>
          <span className="text-gll text-[0.55rem] font-bold uppercase tracking-wider">{p.region}</span>
        </div>
        <h3 className="font-display text-white font-bold text-base leading-tight">{p.name}</h3>
        <p className="text-white/60 text-xs mt-1 line-clamp-2">{p.description}</p>
      </div>
    </Link>
  );
}

export default function Places() {
  const { t } = useLanguage();
  const [result, setResult] = useState({ key: null, places: [], meta: null });
  const [regions, setRegions] = useState([]);
  const [type, setType] = useState('');
  const [region, setRegion] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [page, setPage] = useState(1);

  const queryKey = `${type}|${region}|${debouncedQ}|${page}`;
  const loading = result.key !== queryKey;
  const places = loading ? [] : result.places;
  const meta = loading ? null : result.meta;

  // Debounce the search box and jump back to page 1 whenever it changes.
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    api.get('/places/regions')
      .then((r) => {
        const rows = r.data?.data || [];
        const totals = new Map();
        for (const row of rows) {
          totals.set(row.region, (totals.get(row.region) || 0) + Number(row.count || 0));
        }
        setRegions(
          [...totals.entries()]
            .map(([name, count]) => ({ region: name, count }))
            .sort((a, b) => a.region.localeCompare(b.region)),
        );
      })
      .catch(() => setRegions([]));
  }, []);

  useEffect(() => {
    let alive = true;
    const key = `${type}|${region}|${debouncedQ}|${page}`;
    api.get('/places', {
      params: {
        page,
        limit: PAGE_SIZE,
        place_type: type || undefined,
        region: region || undefined,
        q: debouncedQ || undefined,
      },
    })
      .then((r) => {
        if (!alive) return;
        setResult({ key, places: r.data.data || [], meta: r.data.meta || null });
      })
      .catch(() => {
        if (!alive) return;
        setResult({ key, places: [], meta: null });
      });
    return () => {
      alive = false;
    };
  }, [type, region, debouncedQ, page]);

  const goToPage = (next) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div>
      <div className="px-6 md:px-14 py-12 max-w-7xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display font-bold text-3xl md:text-4xl">{t('places.title')}</h1>
            <p className="text-sm text-muted mt-1">
              {t('places.subtitle')}
            </p>
          </div>
          <Link to="/" className="text-sm font-semibold text-gp hover:underline">{t('places.home')}</Link>
        </div>

        <div className="flex flex-wrap gap-3 mt-6 items-end">
          <div className="w-56">
            <Input
              label={t('places.search')}
              placeholder={t('places.search_placeholder')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="w-64">
            <Select label={t('places.type')} value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
              {TYPES.map((opt) => <option key={opt.value} value={opt.value}>{t(opt.labelKey)}</option>)}
            </Select>
          </div>
          <div className="w-48">
            <Select label={t('places.region')} value={region} onChange={(e) => { setRegion(e.target.value); setPage(1); }}>
              <option value="">{t('places.all_regions')}</option>
              {regions.map((r) => (
                <option key={r.region} value={r.region}>{r.region} ({r.count})</option>
              ))}
            </Select>
          </div>
        </div>

        {loading ? (
          <PageLoader />
        ) : places.length === 0 ? (
          <EmptyState title={t('places.empty_title')} hint={t('places.empty_hint')} />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 mt-8">
              {places.map((p) => (
                <PlaceCard key={p.id} p={p} />
              ))}
            </div>
            {meta && meta.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 mt-8">
                <button
                  disabled={meta.page <= 1}
                  onClick={() => goToPage(meta.page - 1)}
                  className="text-sm font-semibold text-gp disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  {t('tours.prev')}
                </button>
                <span className="text-sm text-muted">{t('common.page')} {meta.page} {t('common.of')} {meta.totalPages}</span>
                <button
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => goToPage(meta.page + 1)}
                  className="text-sm font-semibold text-gp disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  {t('tours.next')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
