import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { PageLoader, EmptyState, Input, Select, Badge } from '../components/ui.jsx';
import { placeImage } from '../data/image.js';

const TYPES = [
  { value: '', label: 'All' },
  { value: 'national_park', label: 'National parks' },
  { value: 'historic_site', label: 'Historic sites' },
  { value: 'beach', label: 'Beaches' },
  { value: 'attraction', label: 'Tourist attractions' },
  { value: 'museum', label: 'Museums' },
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
            {p.placeType.replace(/_/g, ' ')}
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
            <h1 className="font-display font-bold text-3xl md:text-4xl">Places</h1>
            <p className="text-sm text-muted mt-1">
              National parks, historic sites, beaches, museums and tourist attractions across Tanzania.
            </p>
          </div>
          <Link to="/" className="text-sm font-semibold text-gp hover:underline">← Home</Link>
        </div>

        <div className="flex flex-wrap gap-3 mt-6 items-end">
          <div className="w-56">
            <Input
              label="Search places"
              placeholder="e.g. Serengeti, Zanzibar, Kilwa…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="w-64">
            <Select label="Type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </div>
          <div className="w-48">
            <Select label="Region" value={region} onChange={(e) => { setRegion(e.target.value); setPage(1); }}>
              <option value="">All regions</option>
              {regions.map((r) => (
                <option key={r.region} value={r.region}>{r.region} ({r.count})</option>
              ))}
            </Select>
          </div>
        </div>

        {loading ? (
          <PageLoader />
        ) : places.length === 0 ? (
          <EmptyState title="No places found" hint="Try a different search or filter." />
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
                  ← Prev
                </button>
                <span className="text-sm text-muted">Page {meta.page} of {meta.totalPages}</span>
                <button
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => goToPage(meta.page + 1)}
                  className="text-sm font-semibold text-gp disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
