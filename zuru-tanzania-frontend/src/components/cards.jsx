import { Children, useRef } from 'react';
import { Link } from 'react-router-dom';
import { tzs, cap } from '../lib/format';
import { RatingLine } from './Rating.jsx';
import { placeImage } from '../data/images.js';

const TYPE_LABEL = {
  national_park: 'National park',
  historic_site: 'Historic site',
  beach: 'Beach',
  attraction: 'Attraction',
};

const typeLabel = (type = '') =>
  TYPE_LABEL[type] || type.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

const pill =
  'absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-ink shadow-sm';

/* ---------- Place (attraction) ---------- */
export function PlaceCard({ p, className = '' }) {
  return (
    <Link to={`/places/${p.slug}`} className={`group block ${className}`}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-line">
        <img
          src={placeImage(p, 700)}
          alt={p.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {p.placeType && <span className={pill}>{typeLabel(p.placeType)}</span>}
      </div>
      <h3 className="mt-3 line-clamp-2 text-base font-bold leading-snug text-ink decoration-2 underline-offset-2 group-hover:underline">
        {p.name}
      </h3>
      {p.rating != null && (
        <div className="mt-1">
          <RatingLine rating={p.rating} count={p.reviewCount} />
        </div>
      )}
      {p.region && <p className="mt-1 text-sm text-muted">{p.region}</p>}
    </Link>
  );
}

/* ---------- Tour ---------- */
export function TourCard({ t, className = '' }) {
  return (
    <Link to={`/tours/${t.slug}`} className={`group block ${className}`}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-line">
        <img
          src={t.coverImage || placeImage(t.destination, 700)}
          alt={t.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {t.difficulty && <span className={pill}>{cap(t.difficulty)}</span>}
      </div>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-brand">
        {cap(t.category)}
        {t.destination?.name ? ` · ${t.destination.name}` : ''}
      </p>
      <h3 className="mt-0.5 line-clamp-2 text-base font-bold leading-snug text-ink decoration-2 underline-offset-2 group-hover:underline">
        {t.title}
      </h3>
      <div className="mt-1">
        <RatingLine rating={t.rating} count={t.reviewCount} />
      </div>
      <p className="mt-1.5 text-sm text-muted">
        {t.durationDays} day{t.durationDays === 1 ? '' : 's'}
      </p>
      <p className="mt-0.5 text-sm">
        <span className="text-muted">From </span>
        <span className="font-bold text-ink">{tzs(t.priceTzs)}</span>
        <span className="text-muted"> per person</span>
      </p>
    </Link>
  );
}

/* ---------- Destination tile (kept because other pages import DestCard) ---------- */
export function DestCard({ d, tag }) {
  return (
    <Link
      to={`/places/${d.slug}`}
      className="group relative block h-56 overflow-hidden rounded-2xl shadow-card transition-shadow hover:shadow-card-hover"
    >
      <img
        src={placeImage(d, 700)}
        alt={d.name}
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
      <div className="absolute inset-0 flex flex-col justify-end p-4">
        {d.region && (
          <span className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gll">{d.region}</span>
        )}
        <h3 className="text-xl font-bold leading-tight text-white">{d.name}</h3>
        <p className="mt-0.5 text-xs text-white/70">{tag || 'Featured destination'}</p>
      </div>
    </Link>
  );
}

/* ---------- Category tile ---------- */
export function CategoryTile({ to, label, img }) {
  return (
    <Link to={to} className="group relative block h-32 overflow-hidden rounded-2xl sm:h-36">
      <img
        src={img}
        alt=""
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <span className="absolute bottom-3 left-4 text-base font-bold text-white">{label}</span>
    </Link>
  );
}

/* ---------- Loading placeholder ---------- */
export function CardSkeleton() {
  return (
    <div className="animate-pulse" aria-hidden="true">
      <div className="aspect-[4/3] rounded-2xl bg-line/70" />
      <div className="mt-3 h-4 w-3/4 rounded bg-line/70" />
      <div className="mt-2 h-3 w-1/2 rounded bg-line/70" />
    </div>
  );
}

/* ---------- Section heading ---------- */
export function SectionHeader({ title, subtitle, to, cta = 'See all' }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink md:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {to && (
        <Link to={to} className="text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-brand">
          {cta}
        </Link>
      )}
    </div>
  );
}

/* ---------- Horizontal carousel with arrow buttons on desktop ---------- */
const Chevron = ({ dir }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'left' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
  </svg>
);

export function Carousel({ children, itemClass = 'w-[72%] sm:w-[44%] md:w-[31.5%] lg:w-[23.5%]' }) {
  const ref = useRef(null);

  const scroll = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  const arrow =
    'absolute top-24 hidden h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-ink shadow-card hover:shadow-card-hover md:flex cursor-pointer';

  return (
    <div className="relative">
      <div
        ref={ref}
        className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2"
      >
        {Children.toArray(children).map((child, i) => (
          <div key={child.key ?? i} className={`shrink-0 snap-start ${itemClass}`}>
            {child}
          </div>
        ))}
      </div>
      <button type="button" aria-label="Scroll left" onClick={() => scroll(-1)} className={`${arrow} -left-5`}>
        <Chevron dir="left" />
      </button>
      <button type="button" aria-label="Scroll right" onClick={() => scroll(1)} className={`${arrow} -right-5`}>
        <Chevron dir="right" />
      </button>
    </div>
  );
}