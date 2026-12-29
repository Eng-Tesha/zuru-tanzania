import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/client';
import { PageLoader, EmptyState, Badge } from '../components/ui.jsx';
import WishlistButton from '../components/WishlistButton.jsx';
import { placeImage } from '../data/image.js';
import { useLanguage } from '../lib/i18n.jsx';

const TONE = {
  national_park: 'success',
  historic_site: 'neutral',
  beach: 'gold',
  attraction: 'accent',
  museum: 'info',
};

export default function PlaceDetail() {
  const { t } = useLanguage();
  const { slug } = useParams();
  const [state, setState] = useState({ slug: null, place: null, images: [], notFound: false });

  useEffect(() => {
    let alive = true;
    api.get(`/places/${slug}`)
      .then((r) => {
        if (!alive) return;
        const p = r.data.data;
        setState({ slug, place: p, images: [], notFound: false });
        api.get(`/places/${slug}/images`)
          .then((res) => {
            if (!alive) return;
            setState((prev) => (prev.slug === slug ? { ...prev, images: res.data.data || [] } : prev));
          })
          .catch(() => {});
      })
      .catch(() => {
        if (alive) setState({ slug, place: null, images: [], notFound: true });
      });
    return () => { alive = false; };
  }, [slug]);

  // Ignore data fetched for a previously viewed place.
  const place = state.slug === slug ? state.place : null;
  const images = state.slug === slug ? state.images : [];
  const notFound = state.slug === slug && state.notFound;

  if (notFound) return <EmptyState title={t('common.place_not_found')} hint={t('common.not_found_hint')} />;
  if (!place) return <PageLoader />;

  const primaryImage = placeImage(place, 1600);

  return (
    <div>
      {/* Hero */}
      <div className="relative h-72 md:h-96">
        <img src={primaryImage} alt={place.name} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={TONE[place.placeType] || 'neutral'}>{t(`places.type_${place.placeType}`, place.placeType.replace(/_/g, ' '))}</Badge>
                <span className="text-gll text-xs font-bold uppercase tracking-wider">{place.region}</span>
              </div>
              <h1 className="font-display text-white font-bold text-3xl md:text-5xl mt-3">{place.name}</h1>
              <p className="text-white/70 text-sm mt-2">{place.description}</p>
            </div>
            <WishlistButton itemType="place" itemId={place.id} />
          </div>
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
                {t('place.offerings_title')} <span className="text-gp">{place.name}</span>
              </h2>
              <p className="text-sm text-muted mb-4">
                {t('place.offerings_sub')}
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
              <h3 className="font-display font-bold text-lg mb-3">{t('place.about')}</h3>
              <p className="text-sm text-muted leading-relaxed">{place.description}</p>
            </div>

            <div>
              <h3 className="font-display font-bold text-lg mb-3">{t('place.in_area')}</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gp shrink-0" />
                  <span className="text-ink">{t('place.wildlife')}</span>
                  <span className="text-xs text-muted">{t('place.wildlife_sub')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gll shrink-0" />
                  <span className="text-ink">{t('place.guided')}</span>
                  <span className="text-xs text-muted">{t('place.guided_sub')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gm shrink-0" />
                  <span className="text-ink">{t('place.water')}</span>
                  <span className="text-xs text-muted">{t('place.water_sub')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-ink shrink-0" />
                  <span className="text-ink">{t('place.local')}</span>
                  <span className="text-xs text-muted">{t('place.local_sub')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gd shrink-0" />
                  <span className="text-ink">{t('place.accommodation')}</span>
                  <span className="text-xs text-muted">{t('place.accommodation_sub')}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-4">
              <h3 className="font-display font-bold text-lg mb-3">{t('common.photos')}</h3>
              {images.length === 0 ? (
                <p className="text-sm text-muted">{t('common.no_photos')}</p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {images.map((img) => (
                    <img key={img.id} src={img.url} alt="" className="w-full h-20 object-cover rounded-lg" loading="lazy" />
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4">
              <Link to="/places" className="text-sm font-semibold text-gp hover:underline">← {t('place.all_places')}</Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
