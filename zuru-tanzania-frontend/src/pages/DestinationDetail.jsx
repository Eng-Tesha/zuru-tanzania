import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/client';
import { TourCard } from './Home.jsx';
import { PageLoader, EmptyState } from '../components/ui.jsx';

export default function DestinationDetail() {
  const { slug } = useParams();
  const [dest, setDest] = useState(null);
  const [tours, setTours] = useState([]);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setDest(null);
    setNotFound(false);
    api.get(`/destinations/${slug}`)
      .then((r) => setDest(r.data.data))
      .catch(() => setNotFound(true));
  }, [slug]);

  useEffect(() => {
    if (!dest) return;
    api.get('/tours', { params: { destination: dest.slug, limit: 20 } }).then((r) => setTours(r.data.data)).catch(() => {});
  }, [dest]);

  if (notFound) return <EmptyState title="Destination not found" hint="It may be unpublished or removed." />;
  if (!dest) return <PageLoader />;

  return (
    <div>
      <div className="relative h-72 md:h-96">
        {dest.coverImage ? (
          <img src={dest.coverImage} alt={dest.name} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-gp to-gd" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-14">
          <span className="text-gll text-xs font-bold uppercase tracking-wider mb-1">{dest.region}</span>
          <h1 className="font-display text-white font-bold text-3xl md:text-5xl">{dest.name}</h1>
        </div>
      </div>

      <div className="px-6 md:px-14 py-10 max-w-3xl">
        <p className="text-ink leading-relaxed">{dest.description || 'No description yet.'}</p>
      </div>

      <div className="px-6 md:px-14 pb-16">
        <h2 className="font-display font-bold text-2xl mb-5">Tours in {dest.name}</h2>
        {tours.length === 0 ? (
          <EmptyState title="No tours here yet" hint="Check back soon, or browse other destinations." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {tours.map((t) => <TourCard key={t.id} t={t} />)}
          </div>
        )}
        <Link to="/destinations" className="inline-block mt-8 text-sm font-semibold text-gp hover:underline">← All destinations</Link>
      </div>
    </div>
  );
}
