import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/client';
import { TourCard } from './Home.jsx';
import { PageLoader, EmptyState } from '../components/ui.jsx';
import WishlistButton from '../components/WishlistButton.jsx';
import { placeImage } from '../data/image.js';
import { useLanguage } from '../lib/i18n.jsx';

export default function DestinationDetail() {
  const { t } = useLanguage();
  const { slug } = useParams();
  const [state, setState] = useState({ slug: null, dest: null, notFound: false });
  const [toursState, setToursState] = useState({ slug: null, tours: [] });

  useEffect(() => {
    let alive = true;
    api.get(`/destinations/${slug}`)
      .then((r) => {
        if (alive) setState({ slug, dest: r.data?.data || null, notFound: false });
      })
      .catch(() => {
        if (alive) setState({ slug, dest: null, notFound: true });
      });
    return () => { alive = false; };
  }, [slug]);

  // Ignore data fetched for a previously viewed destination.
  const dest = state.slug === slug ? state.dest : null;
  const notFound = state.slug === slug && state.notFound;

  useEffect(() => {
    if (!dest) return undefined;
    let alive = true;
    api.get('/tours', { params: { destination: dest.slug, limit: 20 } })
      .then((r) => { if (alive) setToursState({ slug: dest.slug, tours: r.data?.data || [] }); })
      .catch(() => { if (alive) setToursState({ slug: dest.slug, tours: [] }); });
    return () => { alive = false; };
  }, [dest]);

  if (notFound) return <EmptyState title={t('common.destination_not_found')} hint={t('common.not_found_hint')} />;
  if (!dest) return <PageLoader />;

  const tours = toursState.slug === dest.slug ? toursState.tours : [];
  const heroImage = placeImage(dest, 1600);
  const gallery = (dest.images || []).filter((img) => img?.url);

  return (
    <div>
      <div className="relative h-72 md:h-96">
        <img src={heroImage} alt={dest.name} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-gll text-xs font-bold uppercase tracking-wider mb-1">{dest.region}</span>
              <h1 className="font-display text-white font-bold text-3xl md:text-5xl">{dest.name}</h1>
            </div>
            <WishlistButton itemType="destination" itemId={dest.id} />
          </div>
        </div>
      </div>

      <div className="px-6 md:px-14 py-10 max-w-3xl">
        <p className="text-ink leading-relaxed">{dest.description || t('common.no_description')}</p>
      </div>

      {gallery.length > 0 && (
        <div className="px-6 md:px-14 pb-10 max-w-5xl">
          <h2 className="font-display font-bold text-2xl mb-4">{t('common.photos')}</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {gallery.map((img) => (
              <img
                key={img.id}
                src={img.url}
                alt={dest.name}
                className="w-full h-48 object-cover rounded-xl"
                loading="lazy"
              />
            ))}
          </div>
        </div>
      )}

      <div className="px-6 md:px-14 pb-16">
        <h2 className="font-display font-bold text-2xl mb-5">{t('destination.tours_in')} {dest.name}</h2>
        {tours.length === 0 ? (
          <EmptyState title={t('destination.empty_title')} hint={t('destination.empty_hint')} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {tours.map((tour) => <TourCard key={tour.id} tour={tour} />)}
          </div>
        )}
        <Link to="/destinations" className="inline-block mt-8 text-sm font-semibold text-gp hover:underline">← {t('destination.all')}</Link>
      </div>
    </div>
  );
}
