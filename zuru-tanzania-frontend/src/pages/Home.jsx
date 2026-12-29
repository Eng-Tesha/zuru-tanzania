import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { tzs, cap, dateShort, stayCategory } from '../lib/format';
import { Button } from '../components/ui.jsx';
import { useLanguage } from '../lib/i18n.jsx';
import { cardPhotoSources } from '../data/image.js';

// Order for the homepage destination grid. Only slugs that exist in the
// backend response are used; any missing slug is skipped. Other destinations
// fill the remaining places, so the homepage never shows invented records.
const FEATURED_DESTINATION_SLUGS = [
  'serengeti-national-park',
  'ngorongoro-crater',
  'mount-kilimanjaro',
  'tarangire-national-park',
  'stone-town-old-town',
  'nungwi-beach',
  'paje-beach',
  'selous-nyerere-national-park',
];

function featuredDestinations(list) {
  const bySlug = new Map(list.map((d) => [d.slug, d]));
  const picked = FEATURED_DESTINATION_SLUGS.map((slug) => bySlug.get(slug)).filter(Boolean);
  const pickedIds = new Set(picked.map((d) => d.id));
  return [...picked, ...list.filter((d) => !pickedIds.has(d.id))];
}

const CARD_IMAGE_SIZES = '(min-width: 1024px) 300px, (min-width: 640px) 46vw, 92vw';

const HERO_VIDEOS = [
  '/videos/hero.mp4',
  '/videos/hero2.mp4',
  '/videos/hero3.mp4',
  '/videos/hero4.mp4',
];
const HERO_POSTER = '/photos/serengeti-national-park.jpg';
const PROMO_IMAGE = '/photos/ngorongoro-crater.jpg';

function PlaneIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M17.8 19.2 16 11l3.5-3.5C20.6 6.4 21 5.3 20.5 4.6c-.7-.5-1.8-.1-2.9 1L14 9 5.8 7.2c-.7-.2-1.4 0-1.8.6-.3.5-.2 1.1.2 1.5L8 12l-2 2H3.5l-1 1.5L6 16.5l1 3.5L8.5 19v-2.5l2-2 2.8 3.8c.4.4 1 .5 1.5.2.6-.4.8-1.1.6-1.8Z" />
    </svg>
  );
}

function CompassIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </svg>
  );
}

function ImageFallback({ className = '' }) {
  return <div className={`absolute inset-0 bg-gradient-to-br from-navy via-teal-dark to-navy ${className}`} aria-hidden="true" />;
}

// Shows a photo when it loads. If the URL is missing or broken, shows a brand
// gradient instead of a broken image icon.
function CoverImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <ImageFallback className={className} />;
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
    />
  );
}

function StarIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9L12 2.6Z" />
    </svg>
  );
}

// Card photo with responsive sources and a brand gradient fallback when the
// URL is missing or fails to load.
function CardPicture({ src, alt, sizes = CARD_IMAGE_SIZES, className = '' }) {
  const [failed, setFailed] = useState(false);
  const sources = cardPhotoSources(src);
  if (!src || failed || !sources) return <ImageFallback className={className} />;
  return (
    <picture>
      {sources.webpSrcSet && (
        <source type="image/webp" srcSet={sources.webpSrcSet} sizes={sizes} />
      )}
      <img
        src={sources.src}
        srcSet={sources.srcSet}
        sizes={sizes}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`absolute inset-0 h-full w-full object-cover ${className}`}
      />
    </picture>
  );
}

function EmptyState({ title, hint, to, cta, icon }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-line bg-ivory px-6 py-10 text-center">
      <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-teal/10 text-teal">
        {icon}
      </span>
      <p className="font-display text-lg font-semibold text-navy">{title}</p>
      {hint && <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">{hint}</p>}
      {to && cta && (
        <Link to={to} className="mt-4 text-sm font-semibold text-teal transition-colors hover:text-navy">
          {cta}
        </Link>
      )}
    </div>
  );
}

function SectionSkeleton() {
  return <div className="h-48 animate-pulse rounded-card bg-ivory" aria-hidden="true" />;
}

function CardGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-card border border-line/70 bg-white">
          <div className="aspect-[4/3] animate-pulse bg-ivory" />
          <div className="space-y-2.5 p-5">
            <div className="h-3 w-1/3 animate-pulse rounded bg-ivory" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-ivory" />
            <div className="h-3 w-full animate-pulse rounded bg-ivory" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SectionHeader({ title, sub, to, linkLabel }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-navy md:text-3xl">{title}</h2>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {to && (
        <Link to={to} className="text-sm font-semibold text-teal transition-colors hover:text-navy">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

function DestCard({ d }) {
  const { t } = useLanguage();
  return (
    <Link
      to={`/destinations/${d.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-card border border-line/80 bg-white shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-ivory">
        <CardPicture
          src={d.coverImage}
          alt={d.name}
          className="transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy/50 via-navy/5 to-transparent" />
        {d.region && (
          <span className="absolute left-3 top-3 rounded-full bg-ivory/95 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-teal-dark shadow-soft">
            {d.region}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4 md:p-5">
        <h3 className="font-display text-lg font-semibold leading-snug tracking-tight text-navy md:text-xl">{d.name}</h3>
        {d.description && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{d.description}</p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-3.5">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy transition-colors group-hover:text-teal">
            {t('home.explore_destination')}
            <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
          </span>
          {d.tourCount > 0 && (
            <span className="rounded-full bg-ivory px-2.5 py-1 text-[0.7rem] font-medium text-muted">
              {d.tourCount} {t(d.tourCount === 1 ? 'home.tour_one' : 'home.tours_unit')}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

function TourCard({ tour }) {
  return (
    <Link
      to={`/tours/${tour.slug}`}
      className="group block overflow-hidden rounded-card border border-line bg-white shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover"
    >
      <div className="relative h-44 overflow-hidden">
        <CoverImage src={tour.coverImage} alt={tour.title} className="transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/45 to-transparent" />
        <span className="absolute bottom-3 left-3 rounded-full bg-ivory/95 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-teal-dark">
          {cap(tour.difficulty)}
        </span>
      </div>
      <div className="p-4">
        <div className="mb-1 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-teal">
          {cap(tour.category)}{tour.destination?.name ? ` · ${tour.destination.name}` : ''}
        </div>
        <h3 className="mb-3 font-display text-base font-semibold leading-tight text-navy">{tour.title}</h3>
        <div className="flex items-center justify-between border-t border-line pt-3">
          <span className="text-xs text-muted">{tour.durationDays} day{tour.durationDays > 1 ? 's' : ''}</span>
          <span className="text-sm font-semibold text-navy">{tzs(tour.priceTzs)}</span>
        </div>
      </div>
    </Link>
  );
}

function FlightCard({ f }) {
  const { t } = useLanguage();
  const date = f.departure?.date ? dateShort(f.departure.date) : '';
  const from = f.departure?.airport || f.departure?.city || '';
  const to = f.arrival?.airport || f.arrival?.city || '';
  return (
    <Link
      to={`/flights/${f.id}`}
      className="group block overflow-hidden rounded-card border border-line bg-white shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover"
    >
      <div className="relative flex h-36 flex-col justify-between overflow-hidden bg-gradient-to-br from-navy to-teal-dark p-4 text-white">
        <span className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-sand/15" aria-hidden="true" />
        <div className="relative flex items-center justify-between text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-sand">
          <span>{date}</span>
          <PlaneIcon className="h-4 w-4" />
        </div>
        <div className="relative flex items-center gap-2 font-display text-xl font-semibold">
          <span>{from}</span>
          <span className="text-sand" aria-hidden="true">→</span>
          <span>{to}</span>
        </div>
      </div>
      <div className="p-4">
        <div className="mb-1 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-teal">{f.airline}</div>
        <h3 className="mb-2 font-display text-base font-semibold leading-tight text-navy">{f.flightNumber}</h3>
        <div className="flex items-center justify-between border-t border-line pt-3">
          <span className="text-xs text-muted">{f.stopsText || t('flights.nonstop')}</span>
          <span className="text-sm font-semibold text-navy">{tzs(f.price)}</span>
        </div>
      </div>
    </Link>
  );
}

function HotelCard({ h }) {
  const { t } = useLanguage();
  const location = [h.city, h.region].filter(Boolean).join(', ');
  const category = stayCategory(h.category);
  const rating = Number(h.guestRating);
  const hasRating = Number.isFinite(rating) && rating > 0;
  const reviews = Number(h.reviewCount);
  const hasPrice = Number(h.pricePerNightTzs) > 0;
  return (
    <Link
      to={`/stays/${encodeURIComponent(h.slug)}`}
      className="group flex h-full flex-col overflow-hidden rounded-card border border-line/80 bg-white shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-ivory">
        <CardPicture
          src={h.image}
          alt={h.name}
          className="transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy/50 via-transparent to-transparent" />
        {h.category && (
          <span className="absolute left-3 top-3 rounded-full bg-ivory/95 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-navy shadow-soft">
            {category}{h.stars > 0 ? ` · ${h.stars}★` : ''}
          </span>
        )}
        {h.available === true && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-ivory/95 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-teal-dark">
            <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
            {t('home.available')}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4 md:p-5">
        {location && (
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-teal">{location}</p>
        )}
        <h3 className="mt-1 font-display text-lg font-semibold leading-snug tracking-tight text-navy md:text-xl">{h.name}</h3>
        {hasRating && (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <StarIcon className="h-3.5 w-3.5 text-sand-dark" />
            <span className="font-semibold text-navy">{rating.toFixed(1)}</span>
            {Number.isFinite(reviews) && reviews > 0 && (
              <span>
                ({reviews.toLocaleString('en-US')} {t(reviews === 1 ? 'home.review_one' : 'home.review_many')})
              </span>
            )}
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 border-t border-line/70 pt-3.5">
          <div>
            {hasPrice ? (
              <>
                <span className="text-price block text-sm font-bold md:text-base">{tzs(h.pricePerNightTzs)}</span>
                <span className="text-[0.7rem] text-muted">{t('hotels.per_night')}</span>
              </>
            ) : (
              <span className="text-sm font-semibold text-muted">{t('hotels.price_on_request')}</span>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal transition-colors group-hover:text-navy">
            {t('home.view_stay')}
            <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

function RestaurantCard({ r }) {
  const { t } = useLanguage();
  return (
    <Link
      to={`/restaurants/${r.slug}`}
      className="group block overflow-hidden rounded-card border border-line bg-white shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover"
    >
      <div className="relative h-44 overflow-hidden">
        <CoverImage src={r.image} alt={r.name} className="transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/45 to-transparent" />
        {r.isOpenNow && (
          <span className="absolute bottom-3 left-3 rounded-full bg-ivory/95 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-teal-dark">
            {t('home.open_now')}
          </span>
        )}
      </div>
      <div className="p-4">
        <div className="mb-1 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-teal">{r.cuisine}</div>
        <h3 className="mb-1 font-display text-base font-semibold leading-tight text-navy">{r.name}</h3>
        <p className="text-xs text-muted">{tzs(r.minPriceTzs)}–{tzs(r.maxPriceTzs)}</p>
      </div>
    </Link>
  );
}

export default function Home() {
  const { t } = useLanguage();
  const [destinations, setDestinations] = useState([]);
  const [tours, setTours] = useState([]);
  const [flights, setFlights] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchCategory, setSearchCategory] = useState('Experiences');
  const [activeVideo, setActiveVideo] = useState(0);
  const videoRefs = useRef([]);
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const requests = [
        api.get('/destinations', { params: { limit: 60 } }),
        api.get('/tours', { params: { limit: 6, sort: 'rating' } }),
        api.get('/flights', { params: { limit: 6 } }),
        api.get('/hotels', { params: { limit: 8 } }),
        api.get('/restaurants', { params: { limit: 6 } }),
      ];
      const results = await Promise.allSettled(requests);
      if (!alive) return;
      const list = (i) => {
        const value = results[i];
        if (value.status !== 'fulfilled') return [];
        const data = value.value?.data?.data;
        return Array.isArray(data) ? data : [];
      };
      setDestinations(featuredDestinations(list(0)).slice(0, 8));
      setTours(list(1));
      setFlights(list(2));
      setHotels(list(3));
      setRestaurants(list(4));
      setLoading(false);
    };
    load();
    return () => { alive = false; };
  }, []);

  // Play the active video and pause the others. When it ends, move to the next one.
  useEffect(() => {
    videoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i === activeVideo) {
        v.currentTime = 0;
        const p = v.play();
        if (p && p.catch) p.catch(() => {});
      } else {
        v.pause();
      }
    });
  }, [activeVideo]);

  const onSearch = (e) => {
    e.preventDefault();
    const destinations = {
      Stays: '/stays',
      Flights: '/flights',
      Experiences: '/tours',
      Restaurants: '/restaurants',
      Transport: '/transport',
    };
    const route = destinations[searchCategory] || '/tours';
    navigate(search.trim() && route !== '/flights' ? `${route}?q=${encodeURIComponent(search.trim())}` : route);
  };

  return (
    <div>
      {/* Sticky video background: it stays fixed while the hero text and the
          sections below scroll upward over it. */}
      <div
        className="sticky top-0 overflow-hidden bg-navy-dark"
        style={{ height: 'max(100svh, 560px)' }}
        aria-hidden="true"
      >
        {HERO_VIDEOS.map((src, i) => (
          <video
            key={src}
            ref={(el) => { videoRefs.current[i] = el; }}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
            style={{ opacity: i === activeVideo ? 1 : 0 }}
            src={src}
            poster={i === 0 ? HERO_POSTER : undefined}
            autoPlay={i === 0}
            muted
            playsInline
            preload={i === activeVideo || i === (activeVideo + 1) % HERO_VIDEOS.length ? 'auto' : 'metadata'}
            onEnded={() => setActiveVideo((v) => (v + 1) % HERO_VIDEOS.length)}
          />
        ))}
        {/* Navy overlays keep the heading readable over every video frame. */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, rgba(12,42,71,.94) 0%, rgba(18,59,99,.6) 32%, rgba(18,59,99,.16) 64%, rgba(12,42,71,.06) 100%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-dark/75 via-navy/20 to-transparent" />
      </div>

      <section
        className="relative z-10 flex items-end"
        style={{ marginTop: 'calc(-1 * max(100svh, 560px))', height: 'max(100svh, 560px)' }}
      >
        <div className="relative z-10 w-full px-6 pb-14 md:px-14 md:pb-20">
          <p className="fade-up mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-sand">
            <span className="inline-block h-px w-7 bg-sand" />{t('home.eyebrow')}
          </p>
          <h1
            className="fade-up mb-5 max-w-[11ch] font-display font-extrabold leading-[0.95] tracking-tight text-white"
            style={{ fontSize: 'clamp(2.4rem, 7.5vw, 5.75rem)' }}
          >
            {t('home.discover')}<br /><em className="not-italic text-sand">{t('home.tanzania')}</em>
          </h1>
          <p className="fade-up mb-8 max-w-[480px] text-base leading-relaxed text-white/85">
            {t('home.subtitle')}
          </p>
          <form
            onSubmit={onSearch}
            role="search"
            className="fade-up flex w-full max-w-[600px] flex-col gap-2 rounded-card border border-white/25 bg-ivory/95 p-2 shadow-card backdrop-blur-md transition-shadow focus-within:ring-2 focus-within:ring-teal/40 sm:flex-row sm:items-center"
          >
            <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-line sm:border-b-0 sm:border-r">
              {['Stays', 'Flights', 'Experiences', 'Restaurants', 'Transport'].map((category) => (
                <button
                  type="button"
                  key={category}
                  onClick={() => setSearchCategory(category)}
                  aria-pressed={searchCategory === category}
                  className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${searchCategory === category ? 'bg-navy text-white' : 'text-muted hover:bg-white'}`}
                >
                  {category}
                </button>
              ))}
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="ml-2 h-5 w-5 shrink-0 text-teal" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label={`${searchCategory}: ${t('home.search_placeholder')}`}
                className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-sm font-medium text-charcoal outline-none placeholder:text-muted/80"
                placeholder={searchCategory === 'Flights' ? 'Search routes and airports' : `${t('home.search_placeholder')} · ${searchCategory}`}
              />
            </div>
            <Button type="submit" variant="secondary" className="w-full shrink-0 sm:w-auto">{t('home.search_cta')}</Button>
          </form>
        </div>
      </section>

      <section className="relative z-10 bg-white px-6 py-14 md:px-14 md:py-16">
        <SectionHeader
          title={t('home.destinations_title')}
          sub={t('home.destinations_sub')}
          to="/destinations"
          linkLabel={t('home.view_all')}
        />
        {loading ? (
          <CardGridSkeleton count={8} />
        ) : destinations.length === 0 ? (
          <EmptyState
            icon={<CompassIcon className="h-5 w-5" />}
            title={t('home.destinations_empty')}
            hint={t('home.destinations_empty_hint')}
            to="/destinations"
            cta={t('home.view_all')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {destinations.map((d) => <DestCard key={d.id} d={d} />)}
          </div>
        )}
      </section>

      <section className="relative z-10 bg-ivory px-6 py-14 md:px-14 md:py-16">
        <SectionHeader
          title={t('home.tours_title')}
          sub={t('home.tours_sub')}
          to="/tours"
          linkLabel={t('home.browse_tours')}
        />
        {loading ? (
          <SectionSkeleton />
        ) : tours.length === 0 ? (
          <EmptyState
            icon={<CompassIcon className="h-5 w-5" />}
            title={t('home.tours_empty')}
            hint={t('home.tours_empty_hint')}
            to="/tours"
            cta={t('home.browse_tours')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {tours.map((tour) => <TourCard key={tour.id} tour={tour} />)}
          </div>
        )}
      </section>

      <section className="relative z-10 bg-white px-6 py-14 md:px-14 md:py-16">
        <SectionHeader
          title={t('home.flights_title')}
          sub={t('home.flights_sub')}
          to="/flights"
          linkLabel={t('home.view_flights')}
        />
        {loading ? (
          <SectionSkeleton />
        ) : flights.length === 0 ? (
          <EmptyState
            icon={<PlaneIcon className="h-5 w-5" />}
            title={t('home.flights_empty')}
            hint={t('home.flights_empty_hint')}
            to="/flights"
            cta={t('home.view_flights')}
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {flights.map((f) => <FlightCard key={f.id} f={f} />)}
          </div>
        )}
      </section>

      <section className="relative z-10 bg-ivory px-6 py-14 md:px-14 md:py-16">
        <SectionHeader
          title={t('home.stays_title')}
          sub={t('home.stays_sub')}
          to="/stays"
          linkLabel={t('home.view_stays')}
        />
        {loading ? (
          <CardGridSkeleton count={8} />
        ) : hotels.length === 0 ? (
          <EmptyState
            icon={<CompassIcon className="h-5 w-5" />}
            title={t('home.stays_empty')}
            hint={t('home.stays_empty_hint')}
            to="/stays"
            cta={t('home.view_stays')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {hotels.map((h) => <HotelCard key={h.id} h={h} />)}
          </div>
        )}
      </section>

      <section className="relative z-10 bg-white px-6 py-14 md:px-14 md:py-16">
        <SectionHeader
          title={t('home.restaurants_title')}
          sub={t('home.restaurants_sub')}
          to="/restaurants"
          linkLabel={t('home.view_restaurants')}
        />
        {loading ? (
          <SectionSkeleton />
        ) : restaurants.length === 0 ? (
          <EmptyState
            icon={<CompassIcon className="h-5 w-5" />}
            title={t('home.restaurants_empty')}
            hint={t('home.restaurants_empty_hint')}
            to="/restaurants"
            cta={t('home.view_restaurants')}
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {restaurants.map((r) => <RestaurantCard key={r.id} r={r} />)}
          </div>
        )}
      </section>

      <section className="relative z-10 bg-ivory px-6 pb-16 pt-4 md:px-14 md:pb-20 md:pt-6">
        <div className="relative overflow-hidden rounded-card bg-navy shadow-card">
          <img
            src={PROMO_IMAGE}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-60"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(100deg, rgba(12,42,71,.95) 0%, rgba(18,59,99,.84) 45%, rgba(50,127,123,.5) 100%)',
            }}
          />
          <div className="relative px-6 py-12 md:px-12 md:py-16">
            <div className="max-w-xl">
              <p className="eyebrow text-sand">{t('home.ai_eyebrow')}</p>
              <h2 className="mt-3 font-display text-2xl font-bold leading-tight text-white md:text-4xl">
                {t('home.ai_planner_cta')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/80 md:text-base">
                {t('home.ai_planner_desc')}
              </p>
              <Button as={Link} to="/plan" variant="gold" size="lg" className="mt-6">
                {t('home.ai_plan')}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export { DestCard, TourCard, HotelCard };
