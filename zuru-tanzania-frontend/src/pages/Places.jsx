import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { PageLoader, EmptyState, Input, Select, Badge } from '../components/ui.jsx';
import { palette } from '../lib/palette.js';

const TYPES = [
  { value: '', label: 'All' },
  { value: 'national_park', label: 'National parks' },
  { value: 'historic_site', label: 'Historic sites' },
  { value: 'beach', label: 'Beaches' },
  { value: 'attraction', label: 'Tourist attractions' },
];

const PLACE_IMAGES = {
  serengeti: 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?w=1600&q=78&auto=format&fit=crop',
  ngoro: 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=1600&q=78&auto=format&fit=crop',
  kilim: 'https://images.unsplash.com/photo-1506905925048-f3aa8d0e8aac?w=1600&q=78&auto=format&fit=crop',
  tarang: 'https://images.unsplash.com/photo-1522492946161-66947051408a?w=1600&q=78&auto=format&fit=crop',
  zanz: 'https://images.unsplash.com/photo-1532614877803-6749de87b034?w=1600&q=78&auto=format&fit=crop',
  mafia: 'https://images.unsplash.com/photo-1506905925048-f3aa8d0e8aac?w=1600&q=78&auto=format&fit=crop',
  stone: 'https://images.unsplash.com/photo-1514031877743-99ad889c394b?w=1600&q=78&auto=format&fit=crop',
  jama: 'https://images.unsplash.com/photo-1512106877356-c9c1b3a3f5ce?w=1600&q=78&auto=format&fit=crop',
};

function PlaceCard({ p }) {
  const img = PLACE_IMAGES[p.slug?.split('-').pop()] || PLACE_IMAGES.jama;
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
          <Badge tone={p.placeType === 'national_park' ? 'success' : p.placeType === 'historic_site' ? 'neutral' : p.placeType === 'beach' ? 'gold' : 'accent'}>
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
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [meta, setMeta] = useState(null);

  useEffect(() => {
    setLoading(true);
    api.get('/places', {
      params: {
        limit: 60,
        place_type: type || undefined,
        q: q || undefined,
      },
    })
      .then((r) => {
        setPlaces(r.data.data || []);
        setMeta(r.data.meta);
      })
      .catch(() => setPlaces([]))
      .finally(() => setLoading(false));
  }, [type, q]);

  const categories = [];
  const seen = new Set();
  (places || []).forEach((p) => {
    if (!seen.has(p.region)) {
      seen.add(p.region);
      categories.push(p.region);
    }
  });

  return (
    <div>
      <div className="px-6 md:px-14 py-12 max-w-7xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display font-bold text-3xl md:text-4xl">Places</h1>
            <p className="text-sm text-muted mt-1">
              National parks, historic sites, beaches and tourist attractions across Tanzania.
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
            <Select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </div>
          <div className="w-40">
            <Select label="Region" value="" onChange={(e) => setType(e.target.value)}>
              <option value="">All regions</option>
              {categories.map((r) => (
                <option key={r} value={r}>{r}</option>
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
                  onClick={() => window.scrollTo({ top: 0 })}
                  className="text-sm font-semibold text-gp disabled:opacity-30 cursor-pointer"
                >
                  ← Prev
                </button>
                <span className="text-sm text-muted">Page {meta.page} of {meta.totalPages}</span>
                <button
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => window.scrollTo({ top: 0 })}
                  className="text-sm font-semibold text-gp disabled:opacity-30 cursor-pointer"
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
