import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { tzs, cap } from '../lib/format';
import { Button } from '../components/ui.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const HERO_IMG = 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?w=1600&q=78&auto=format&fit=crop';

function DestCard({ d }) {
  const { t } = useLanguage();
  return (
    <Link to={`/destinations/${d.slug}`} className="group relative rounded-2xl overflow-hidden h-56 shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300 block">
      {d.coverImage ? (
        <img src={d.coverImage} alt={d.name} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-gp to-gd" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
      <div className="absolute inset-0 flex flex-col justify-end p-4">
        <span className="text-gll text-[0.62rem] font-bold uppercase tracking-wider mb-1">{d.region}</span>
        <h3 className="font-display text-white font-bold text-xl leading-tight">{d.name}</h3>
        {d.tourCount !== undefined && <p className="text-white/60 text-xs mt-0.5">{d.tourCount} {t('home.tours_unit')}</p>}
      </div>
    </Link>
  );
}

function TourCard({ t }) {
  return (
    <Link to={`/tours/${t.slug}`} className="group rounded-2xl overflow-hidden bg-white border border-line hover:shadow-xl transition-shadow duration-300 block">
      <div className="relative h-44">
        {t.coverImage ? (
          <img src={t.coverImage} alt={t.title} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-gm to-gd" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
        <span className="absolute bottom-3 left-3 text-[0.64rem] font-bold px-2 py-0.5 rounded bg-white/90 text-gp">{cap(t.difficulty)}</span>
      </div>
      <div className="p-4">
        <div className="text-[0.62rem] font-bold text-gm uppercase tracking-wider mb-1">{cap(t.category)} · {t.destination?.name}</div>
        <h3 className="font-display font-semibold text-[1rem] leading-tight mb-2">{t.title}</h3>
        <div className="flex items-center justify-between pt-3 border-t border-line">
          <span className="text-xs text-muted">🕐 {t.durationDays} day{t.durationDays > 1 ? 's' : ''}</span>
          <span className="font-bold text-sm">{tzs(t.priceTzs)}</span>
        </div>
      </div>
    </Link>
  );
}

export default function Home() {
  const { t } = useLanguage();
  const [destinations, setDestinations] = useState([]);
  const [tours, setTours] = useState([]);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/destinations', { params: { limit: 8 } }).then((r) => setDestinations(r.data.data)).catch(() => {});
    api.get('/tours', { params: { limit: 6, sort: 'rating' } }).then((r) => setTours(r.data.data)).catch(() => {});
  }, []);

  const onSearch = (e) => {
    e.preventDefault();
    navigate(search.trim() ? `/tours?q=${encodeURIComponent(search.trim())}` : '/tours');
  };

  return (
    <div>
      <section className="relative h-[92vh] min-h-[560px] flex items-end overflow-hidden">
        <div className="absolute inset-0">
          <img src={HERO_IMG} alt="Tanzania landscape" className="w-full h-full object-cover" />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to top,rgba(8,18,8,.88) 0%,rgba(8,18,8,.28) 38%,rgba(8,18,8,.1) 70%,transparent 100%)' }} />
        </div>
        <div className="relative z-10 w-full px-6 md:px-14 pb-16 md:pb-20">
          <p className="fade-up flex items-center gap-2 text-gll text-xs font-semibold mb-4 tracking-wider">
            <span className="w-7 h-px bg-gll inline-block" />{t('home.eyebrow')}
          </p>
          <h1 className="fade-up font-display font-extrabold leading-[.9] text-white mb-5 tracking-tight" style={{ fontSize: 'clamp(2.6rem,9.5vw,7rem)', letterSpacing: '-.025em' }}>
            {t('home.discover')}<br /><em className="not-italic text-gll">{t('home.tanzania')}</em>
          </h1>
          <p className="fade-up text-white/70 text-base leading-relaxed max-w-[440px] mb-8">
            {t('home.subtitle')}
          </p>
          <form onSubmit={onSearch} className="fade-up flex items-center gap-2 max-w-[560px] rounded-2xl px-4 py-2 border border-white/16" style={{ background: 'rgba(255,255,255,.1)', backdropFilter: 'blur(22px)' }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent border-0 outline-0 text-white font-medium text-sm placeholder-white/42 px-2 py-2"
              placeholder={t('home.search_placeholder')}
            />
            <Button type="submit" variant="gold">{t('home.search_cta')}</Button>
          </form>
        </div>
      </section>

      <section className="px-6 md:px-14 py-16">
        <div className="flex items-end justify-between mb-6 flex-wrap gap-3">
          <div>
            <h2 className="font-display font-bold tracking-tight mb-1 text-2xl md:text-3xl">{t('home.destinations_title')}</h2>
            <p className="text-sm text-muted">{t('home.destinations_sub')}</p>
          </div>
          <Link to="/destinations" className="text-sm font-semibold text-gp hover:underline">{t('home.view_all')}</Link>
        </div>
        {destinations.length === 0 ? (
          <p className="text-sm text-muted">{t('home.destinations_empty')}</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {destinations.map((d) => <DestCard key={d.id} d={d} />)}
          </div>
        )}
      </section>

      <section className="px-6 md:px-14 py-16 bg-white">
        <div className="flex items-end justify-between mb-6 flex-wrap gap-3">
          <div>
            <h2 className="font-display font-bold tracking-tight mb-1 text-2xl md:text-3xl">{t('home.tours_title')}</h2>
            <p className="text-sm text-muted">{t('home.tours_sub')}</p>
          </div>
          <Link to="/tours" className="text-sm font-semibold text-gp hover:underline">{t('home.browse_tours')}</Link>
        </div>
        {tours.length === 0 ? (
          <p className="text-sm text-muted">{t('home.tours_empty')}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {tours.map((t) => <TourCard key={t.id} t={t} />)}
          </div>
        )}
      </section>
    </div>
  );
}

export { DestCard, TourCard };
