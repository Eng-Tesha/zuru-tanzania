import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';
import { Button, PageLoader } from '../components/ui.jsx';
import { tzs, stayCategory } from '../lib/format.js';
import { useLanguage } from '../lib/i18n.jsx';
import { cardPhotoSources } from '../data/image.js';

const HERO_SIZES = '(min-width: 1024px) 1056px, 100vw';

function StarIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9L12 2.6Z" />
    </svg>
  );
}

function PinIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function CheckIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function PhotoFallback({ alt, label = true }) {
  return (
    <div
      role="img"
      aria-label={alt}
      className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-navy via-teal-dark to-navy"
    >
      {label && <span className="font-display text-lg font-semibold text-sand">Zuru Tanzania</span>}
    </div>
  );
}

// Shows a property photo with responsive sources. If the URL is missing or
// fails to load, shows a brand gradient instead of a broken image.
function StayPhoto({ src, alt, sizes = HERO_SIZES, priority = false, label = true }) {
  const [failed, setFailed] = useState(false);
  const sources = cardPhotoSources(src, 1600);
  if (!src || failed || !sources) return <PhotoFallback alt={alt} label={label} />;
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
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailed(true)}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </picture>
  );
}

export default function HotelDetail() {
  const { t } = useLanguage();
  const { slug } = useParams();
  const [state, setState] = useState({ slug: null, hotel: null, place: null, notFound: false, error: '' });

  useEffect(() => {
    let alive = true;
    api.get(`/hotels/${slug}`)
      .then((r) => {
        if (!alive) return;
        const h = r.data?.data || null;
        if (!h) {
          setState({ slug, hotel: null, place: null, notFound: true, error: '' });
          return;
        }
        setState({ slug, hotel: h, place: null, notFound: false, error: '' });
        if (h.placeSlug) {
          api.get(`/places/${h.placeSlug}`)
            .then((res) => {
              if (!alive) return;
              const p = res.data?.data;
              if (p) setState((prev) => (prev.slug === slug ? { ...prev, place: p } : prev));
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (!alive) return;
        if (err?.response?.status === 404) {
          setState({ slug, hotel: null, place: null, notFound: true, error: '' });
        } else {
          setState({ slug, hotel: null, place: null, notFound: false, error: apiErrorMessage(err, 'Could not load this stay') });
        }
      });
    return () => { alive = false; };
  }, [slug]);

  const hotel = state.slug === slug ? state.hotel : null;
  const place = state.slug === slug ? state.place : null;
  const notFound = state.slug === slug && state.notFound;
  const error = state.slug === slug ? state.error : '';

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center md:px-8">
        <p className="font-display text-2xl font-bold text-navy">{t('stay.not_found')}</p>
        <p className="mt-2 text-sm text-muted">{t('common.not_found_hint')}</p>
        <Button as={Link} to="/stays" variant="primary" className="mt-6">
          {t('stay.all_stays')}
        </Button>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center md:px-8">
        <p className="font-display text-2xl font-bold text-navy">{t('stay.load_error')}</p>
        <p className="mt-2 text-sm text-muted">{error}</p>
        <Button as={Link} to="/stays" variant="primary" className="mt-6">
          {t('stay.all_stays')}
        </Button>
      </div>
    );
  }

  if (!hotel) {
    return (
      <div className="min-h-[50vh]">
        <PageLoader />
      </div>
    );
  }

  const location = [hotel.city, hotel.region].filter(Boolean).join(', ');
  const fullLocation = [hotel.address, hotel.city, hotel.region].filter(Boolean).join(', ');
  const category = stayCategory(hotel.category);
  const rating = Number(hotel.guestRating);
  const hasRating = Number.isFinite(rating) && rating > 0;
  const reviews = Number(hotel.reviewCount);
  const hasPrice = Number(hotel.pricePerNightTzs) > 0;
  const amenities = Array.isArray(hotel.amenities) ? hotel.amenities.filter(Boolean) : [];
  const features = Array.isArray(hotel.features) ? hotel.features.filter(Boolean) : [];
  const highlights = features.filter((item) => !amenities.includes(item));

  // The hotels API returns one cover image. `images` is read too, so extra
  // property photos appear in the gallery as soon as the API provides them.
  const extraPhotos = Array.isArray(hotel.images)
    ? hotel.images.map((img) => (typeof img === 'string' ? img : img?.url))
    : [];
  const photos = [...new Set([hotel.image, ...extraPhotos].filter((src) => typeof src === 'string' && src.trim()))];
  const primaryAlt = location ? `${hotel.name} in ${location}` : hotel.name;

  const details = [
    hotel.category ? [t('stay.category'), category] : null,
    hotel.stars > 0 ? [t('stay.star_rating'), `${hotel.stars} ★`] : null,
    hotel.checkIn ? [t('stay.check_in'), hotel.checkIn] : null,
    hotel.checkOut ? [t('stay.check_out'), hotel.checkOut] : null,
    hotel.maxGuests > 0 ? [t('stay.max_guests'), `${hotel.maxGuests} ${t('stay.guests')}`] : null,
    location ? [t('stay.location'), location] : null,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-10">
      <nav aria-label={t('stay.breadcrumb')} className="mb-5 text-sm">
        <Link to="/stays" className="font-semibold text-teal transition-colors hover:text-navy">
          ← {t('stay.all_stays')}
        </Link>
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        {hotel.category && (
          <span className="rounded-full border border-line bg-ivory px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-teal-dark">
            {category}{hotel.stars > 0 ? ` · ${hotel.stars}★` : ''}
          </span>
        )}
        {hotel.available === true && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-teal-dark">
            <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
            {t('stay.available')}
          </span>
        )}
      </div>

      <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-navy md:text-5xl">
        {hotel.name}
      </h1>

      {fullLocation && (
        <p className="mt-2 flex items-start gap-1.5 text-sm text-muted">
          <PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
          <span>{fullLocation}</span>
        </p>
      )}

      {hasRating && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold text-navy">
            <StarIcon className="h-4 w-4 text-sand-dark" />
            {rating.toFixed(1)}
          </span>
          <span className="text-muted">
            ({reviews.toLocaleString('en-US')} {t(reviews === 1 ? 'home.review_one' : 'home.review_many')})
          </span>
        </p>
      )}

      {/* Gallery: one large primary photo, plus extra property photos only when
          the backend record provides them. */}
      <div className="mt-6 overflow-hidden rounded-card border border-line/70 bg-ivory shadow-soft">
        <div className="relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-[2/1]">
          <StayPhoto key={photos[0] || 'fallback'} src={photos[0]} alt={primaryAlt} sizes={HERO_SIZES} priority />
        </div>
        {photos.length > 1 && (
          <div className="grid grid-cols-2 gap-1 bg-line/50 sm:grid-cols-3">
            {photos.slice(1).map((src, i) => (
              <div key={src} className="relative aspect-[4/3] overflow-hidden bg-ivory">
                <StayPhoto
                  src={src}
                  alt={`${hotel.name}, photo ${i + 2}`}
                  sizes="(min-width: 640px) 33vw, 50vw"
                  label={false}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
        <div className="order-2 min-w-0 space-y-8 md:space-y-10 lg:order-1">
          <section aria-labelledby="stay-about">
            <h2 id="stay-about" className="font-display text-2xl font-bold text-navy">{t('stay.about')}</h2>
            <p className="mt-3 text-base leading-relaxed text-charcoal">
              {hotel.description || t('common.no_description')}
            </p>
          </section>

          {amenities.length > 0 && (
            <section aria-labelledby="stay-amenities">
              <h2 id="stay-amenities" className="font-display text-2xl font-bold text-navy">{t('stay.amenities')}</h2>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {amenities.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 rounded-input border border-line/70 bg-white px-3.5 py-2.5 text-sm text-charcoal">
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {highlights.length > 0 && (
            <section aria-labelledby="stay-highlights">
              <h2 id="stay-highlights" className="font-display text-2xl font-bold text-navy">{t('stay.highlights')}</h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {highlights.map((item) => (
                  <li key={item} className="rounded-full border border-line bg-white px-3.5 py-1.5 text-sm text-charcoal">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {details.length > 0 && (
            <section aria-labelledby="stay-details">
              <h2 id="stay-details" className="font-display text-2xl font-bold text-navy">{t('stay.details')}</h2>
              <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
                {details.map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4 border-b border-line/70 pb-3">
                    <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{label}</dt>
                    <dd className="text-right text-sm font-semibold text-navy">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {(fullLocation || place?.slug) && (
            <section aria-labelledby="stay-location">
              <h2 id="stay-location" className="font-display text-2xl font-bold text-navy">{t('stay.location')}</h2>
              <div className="mt-3 space-y-1.5 text-sm">
                {fullLocation && <p className="text-charcoal">{fullLocation}</p>}
                {place?.slug && (
                  <p>
                    <Link to={`/places/${place.slug}`} className="font-semibold text-teal transition-colors hover:text-navy">
                      {t('stay.explore_area')}: {place.name} →
                    </Link>
                  </p>
                )}
              </div>
            </section>
          )}
        </div>

        <aside
          aria-labelledby="stay-booking"
          className="order-1 lg:order-2 lg:sticky lg:top-24 lg:self-start"
        >
          <div className="rounded-card border border-line bg-white p-6 shadow-soft">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">{t('stay.price_per_night')}</p>
            {hasPrice ? (
              <p className="mt-1.5 font-display text-2xl font-bold text-navy">
                {tzs(hotel.pricePerNightTzs)}
                <span className="ml-1.5 font-sans text-sm font-medium text-muted">{t('hotels.per_night')}</span>
              </p>
            ) : (
              <p className="mt-1.5 font-display text-xl font-bold text-navy">{t('hotels.price_on_request')}</p>
            )}
            <p className="mt-1 text-xs text-muted">{t('nav.currency_note')}</p>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 text-sm">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{t('stay.availability')}</span>
              {hotel.available === true ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-teal-dark">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
                  {t('stay.available')}
                </span>
              ) : (
                <span className="font-semibold text-muted">{t('stay.unavailable')}</span>
              )}
            </div>

            <div className="mt-5 border-t border-line pt-5">
              <h2 id="stay-booking" className="font-display text-lg font-bold text-navy">{t('stay.booking')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t('stay.booking_note')}</p>
              <div className="mt-4 grid gap-2.5">
                <Button as={Link} to="/tours" variant="primary" className="w-full">
                  {t('stay.browse_tours')}
                </Button>
                <Button as={Link} to="/destinations" variant="outline" className="w-full">
                  {t('stay.browse_destinations')}
                </Button>
              </div>
            </div>

            <Link
              to="/stays"
              className="mt-4 inline-block text-sm font-semibold text-teal transition-colors hover:text-navy"
            >
              ← {t('stay.all_stays')}
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
