import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { PageLoader, EmptyState, Badge, Button, Alert } from '../components/ui.jsx';
import { palette } from '../lib/palette.js';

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

const TONE = {
  national_park: 'text-green-800 bg-green-50 border-green-200',
  historic_site: 'text-ink bg-cream border-border',
  beach: 'text-gold-800 bg-gold-50 border-gold-200',
  attraction: 'text-blue-800 bg-blue-50 border-blue-200',
};

export default function PlaceDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [place, setPlace] = useState(null);
  const [images, setImages] = useState([]);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPlace(null);
    setNotFound(false);
    api.get(`/places/${slug}`)
      .then((r) => {
        const p = r.data.data;
        setPlace(p);
        api.get(`/places/${slug}/images`).then((r) => setImages(r.data.data)).catch(() => {});
      })
      .catch(() => setNotFound(true));
  }, [slug]);

  const addFavorite = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      // Backend placeholder for the future wishlist API. The UI still moves the
      // user along so the flow is interactive in-development.
      await new Promise((r) => setTimeout(r, 600));
      navigate('/places');
    } catch {
      setBusy(false);
    } finally {
      setBusy(false);
    }
  };

  if (notFound) return <EmptyState title="Place not found" hint="It may be unpublished or removed." />;
  if (!place) return <PageLoader />;

  const primaryImage = place.coverImage || PLACE_IMAGES[place.slug?.split('-').pop()] || PLACE_IMAGES.jama;

  return (
    <div>
      {/* Hero */}
      <div className="relative h-72 md:h-96">
        {primaryImage ? (
          <img src={primaryImage} alt={place.name} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className={`absolute inset-0 bg-gradient-to-br from-gd to-gd`} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-14">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={TONE[place.placeType] || 'neutral'}>{place.placeType.replace(/_/g, ' ')}</Badge>
            <span className="text-gll text-xs font-bold uppercase tracking-wider">{place.region}</span>
          </div>
          <h1 className="font-display text-white font-bold text-3xl md:text-5xl mt-3">{place.name}</h1>
          <p className="text-white/70 text-sm mt-2">{place.description}</p>
        </div>
      </div>

      <div className="px-6 md:px-14 py-10 max-w-5xl mx-auto">
        <div className="grid md:grid-cols-[1fr_300px] gap-10">
          {/* Description + offerings */}
          <div>
            <p className="text-ink leading-relaxed mb-6">{place.description}</p>

            {place.latitude != null && place.longitude != null && (
              <div className="mb-6 flex items-center gap-3 text-sm text-muted">
                <span className="text-lg">📍</span>
                <span>Lat {place.latitude}, Lng {place.longitude}</span>
              </div>
            )}

            <section aria-labelledby="offerings">
              <h2 id="offerings" className="font-display font-bold text-2xl mb-4">
                What's offered at <span className="text-gp">{place.name}</span>
              </h2>
              <p className="text-sm text-muted mb-4">
                Everything you can do, see, eat, or experience in this specific area.
              </p>
              <div className="grid gap-3">
                {place.offerings?.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 border border-line rounded-xl p-4 hover:border-gp hover:shadow-sm transition-all">
                    <span className="text-xl mt-0.5 shrink-0">{item.startsWith('•') || item.startsWith('*') ? '' : '✓'}</span>
                    <span className="text-ink">{item}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <aside className="border border-line rounded-2xl p-5 space-y-5">
            <div>
              <h3 className="font-display font-bold text-lg mb-3">About</h3>
              <p className="text-sm text-muted leading-relaxed">{place.description}</p>
            </div>

            <div>
              <h3 className="font-display font-bold text-lg mb-3">In this area</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gp shrink-0" />
                  <span className="text-ink">Wildlife viewing</span>
                  <span className="text-xs text-muted">4x4 · walking · balloon</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gll shrink-0" />
                  <span className="text-ink">Guided tours</span>
                  <span className="text-xs text-muted">Cultural · historic · coastal</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gm shrink-0" />
                  <span className="text-ink">Water activities</span>
                  <span className="text-xs text-muted">Snorkelling · diving · sailing</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-ink shrink-0" />
                  <span className="text-ink">Local experiences</span>
                  <span className="text-xs text-muted">Farms · villages · markets</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gd shrink-0" />
                  <span className="text-ink">Accommodation</span>
                  <span className="text-xs text-muted">Lodges · camps · hotels</span>
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-4">
              <h3 className="font-display font-bold text-lg mb-3">Photos</h3>
              {images.length === 0 ? (
                <p className="text-sm text-muted">No photos yet.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {images.map((img) => (
                    <img key={img.id} src={img.url} alt="" className="w-full h-20 object-cover rounded-lg" loading="lazy" />
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4">
              <Link to="/places" className="text-sm font-semibold text-gp hover:underline">← All places →</Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
