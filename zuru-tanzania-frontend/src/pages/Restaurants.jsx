import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../lib/i18n.jsx';
import { Alert, Badge, Button, EmptyState, Input, PageLoader, Select, Textarea } from '../components/ui.jsx';
import WishlistButton from '../components/WishlistButton.jsx';
import { tzs } from '../lib/format.js';

const INITIAL_RESERVATION = {
  reservationDate: '',
  reservationTime: '19:00',
  guests: 2,
  specialRequests: '',
};

const TODAY = (() => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
})();

function RestaurantCover({ restaurant }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative h-48 overflow-hidden bg-gradient-to-br from-navy via-teal-dark to-navy">
      {restaurant.image && !failed && (
        <img
          src={restaurant.image}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
          onError={() => setFailed(true)}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-navy/70 via-navy/10 to-transparent" />
      <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-navy/35 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-sand" />
          {restaurant.cuisine || 'Restaurant'}
        </span>
        {restaurant.priceLevel > 0 && (
          <span className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold tracking-wider text-navy">
            {'$'.repeat(Math.min(5, restaurant.priceLevel))}
          </span>
        )}
      </div>
    </div>
  );
}

export default function Restaurants() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const incomingDraft = location.state?.restaurantReservationDraft;
  const [items, setItems] = useState([]);
  const [q, setQ] = useState(() => incomingDraft?.query || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [reservation, setReservation] = useState(() => ({
    ...INITIAL_RESERVATION,
    ...incomingDraft?.reservation,
  }));
  const [reservationBusy, setReservationBusy] = useState(false);
  const [reservationError, setReservationError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    let alive = true;
    api
      .get('/restaurants', { params: q ? { q } : {} })
      .then(({ data }) => { if (alive) setItems(data.data || []); })
      .catch((err) => { if (alive) setError(apiErrorMessage(err, t('restaurants.load_error'))); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, t]);

  useEffect(() => {
    if (!incomingDraft?.slug) return undefined;
    let alive = true;
    api.get(`/restaurants/${incomingDraft.slug}`)
      .then(({ data }) => {
        if (!alive) return;
        setSelected(data.data);
        navigate(location.pathname, { replace: true, state: null });
      })
      .catch((err) => {
        if (!alive) return;
        setError(apiErrorMessage(err, t('restaurants.load_error')));
        navigate(location.pathname, { replace: true, state: null });
      });
    return () => { alive = false; };
  }, [incomingDraft, location.pathname, navigate, t]);

  useEffect(() => {
    if (!selected) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selected]);

  const openReservation = (restaurant) => {
    setSelected(restaurant);
    setReservation({ ...INITIAL_RESERVATION });
    setReservationError('');
    setConfirmation(null);
  };

  const updateReservation = (field, value) => {
    setReservation((current) => ({ ...current, [field]: value }));
    setReservationError('');
    setConfirmation(null);
  };

  const signInState = selected ? {
    from: {
      pathname: location.pathname,
      state: {
        restaurantReservationDraft: {
          slug: selected.slug,
          query: q,
          reservation,
        },
      },
    },
  } : undefined;

  const submitReservation = async (event) => {
    event.preventDefault();
    setReservationError('');
    if (!user) {
      navigate('/login', { state: signInState });
      return;
    }

    setReservationBusy(true);
    try {
      const { data } = await api.post(`/restaurants/${selected.slug}/reservations`, {
        ...reservation,
        guests: Number(reservation.guests),
      });
      setConfirmation(data.data);
    } catch (err) {
      setReservationError(apiErrorMessage(err, t('restaurants.reservation_error')));
    } finally {
      setReservationBusy(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-page px-5 py-8 md:px-8 md:py-10">
      <div className="mb-8 rounded-3xl bg-gradient-to-br from-navy-dark via-navy to-teal-dark px-6 py-8 text-white shadow-card sm:px-9 sm:py-10">
        <Link to="/" className="text-sm font-medium text-white/75 transition hover:text-white">
          {t('common.back_home')}
        </Link>
        <div className="mt-7 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sand">{t('restaurants.eyebrow')}</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {t('restaurants.title')}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/75 sm:text-base">
            {t('restaurants.subtitle')}
          </p>
          <div className="mt-6 max-w-lg">
            <Input
              type="search"
              aria-label={t('restaurants.search_label')}
              placeholder={t('restaurants.search_placeholder')}
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setLoading(true);
                setError('');
              }}
              className="border-white/30 bg-white text-charcoal placeholder:text-muted/70"
            />
          </div>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{t('restaurants.directory_eyebrow')}</p>
          <h2 className="mt-1 font-display text-xl font-bold text-heading">{t('restaurants.directory_title')}</h2>
        </div>
        {!loading && !error && (
          <p className="text-sm text-muted">{items.length} {t('restaurants.places_to_dine')}</p>
        )}
      </div>

      {loading ? (
        <div className="rounded-3xl border border-line bg-white"><PageLoader /></div>
      ) : error ? (
        <Alert>{error}</Alert>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-line bg-white">
          <EmptyState
            title={t('restaurants.empty')}
            hint={q ? `${t('restaurants.empty_for')} “${q}”.` : t('restaurants.empty_hint')}
          />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((restaurant) => (
            <article key={restaurant.id} className="group overflow-hidden rounded-3xl border border-line bg-white shadow-soft transition duration-200 hover:-translate-y-1 hover:shadow-card-hover">
              <RestaurantCover restaurant={restaurant} />
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-lg font-bold text-heading">{restaurant.name}</h3>
                    <p className="mt-1 text-sm text-muted">
                      {[restaurant.city, restaurant.region].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  {restaurant.rating > 0 && (
                    <span className="shrink-0 rounded-full bg-sand/30 px-2.5 py-1 text-xs font-bold text-charcoal">
                      ★ {Number(restaurant.rating).toFixed(1)}
                    </span>
                  )}
                  <WishlistButton itemType="restaurant" itemId={restaurant.id} variant="icon" className="shrink-0 border-line" />
                </div>

                {restaurant.description && (
                  <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-muted">
                    {restaurant.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={restaurant.isOpenNow ? 'success' : 'neutral'}>
                      {restaurant.isOpenNow ? t('restaurants.open_now') : t('restaurants.check_hours')}
                    </Badge>
                    {restaurant.minPriceTzs > 0 && restaurant.maxPriceTzs > 0 && (
                      <span className="text-xs text-muted">
                        {tzs(restaurant.minPriceTzs)}–{tzs(restaurant.maxPriceTzs)}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted">{restaurant.hours || ''}</span>
                </div>

                <Button type="button" onClick={() => openReservation(restaurant)} className="mt-4 w-full">
                  {t('restaurants.reserve_table')}
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-[300] flex items-end justify-center bg-navy/55 p-0 backdrop-blur-sm md:items-center md:p-6" role="dialog" aria-modal="true" aria-labelledby="restaurant-reservation-title">
          <button
            type="button"
            aria-label={t('restaurants.close_reservation')}
            onClick={() => setSelected(null)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-line bg-white shadow-2xl md:rounded-3xl">
            <div className="flex items-start justify-between gap-4 bg-gradient-to-r from-navy to-teal-dark px-6 py-5 text-white sm:px-7">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sand">{t('restaurants.reservation_eyebrow')}</p>
                <h2 id="restaurant-reservation-title" className="mt-1 truncate font-display text-2xl font-bold text-white">
                  {selected.name}
                </h2>
                <p className="mt-1 text-sm text-white/70">
                  {[selected.cuisine, selected.city, selected.region].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('restaurants.close_reservation')}
                onClick={() => setSelected(null)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 text-2xl leading-none text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                ×
              </button>
            </div>

            <div className="p-6 sm:p-7">
              <p className="mb-5 text-sm leading-6 text-muted">{t('restaurants.reservation_hint')}</p>
              <form onSubmit={submitReservation} className="space-y-4">
                <Input
                  label={t('restaurants.date')}
                  required
                  min={TODAY}
                  type="date"
                  value={reservation.reservationDate}
                  onChange={(event) => updateReservation('reservationDate', event.target.value)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label={t('restaurants.time')}
                    required
                    type="time"
                    value={reservation.reservationTime}
                    onChange={(event) => updateReservation('reservationTime', event.target.value)}
                  />
                  <Select
                    label={t('restaurants.guests')}
                    value={reservation.guests}
                    onChange={(event) => updateReservation('guests', Number(event.target.value))}
                  >
                    {Array.from({ length: 30 }, (_, index) => index + 1).map((count) => (
                      <option key={count} value={count}>{count}</option>
                    ))}
                  </Select>
                </div>
                <Textarea
                  label={t('restaurants.special_requests')}
                  rows={3}
                  maxLength={1000}
                  value={reservation.specialRequests}
                  onChange={(event) => updateReservation('specialRequests', event.target.value)}
                  placeholder={t('restaurants.special_requests_placeholder')}
                />

                {reservationError && <Alert>{reservationError}</Alert>}
                {confirmation && (
                  <Alert tone="success">
                    <p className="font-semibold">{t('restaurants.reservation_created')}</p>
                    <p className="mt-1">{t('restaurants.reference')}: {confirmation.reference}</p>
                    <p className="mt-1">
                      {confirmation.reservationDate} · {confirmation.reservationTime} · {confirmation.guests} {t('restaurants.guests').toLowerCase()}
                    </p>
                    <p className="mt-2 text-xs">{t('restaurants.confirmation_note')}</p>
                    <Link to="/bookings?tab=restaurants" onClick={() => setSelected(null)} className="mt-2 inline-block text-xs font-semibold text-teal-dark underline underline-offset-2">
                      {t('bookings.view_my_bookings', 'View in My bookings')} →
                    </Link>
                  </Alert>
                )}
                {!user && (
                  <p className="text-xs leading-relaxed text-muted">
                    {t('restaurants.sign_in_required')}{' '}
                    <Link to="/login" state={signInState} className="font-semibold text-teal-dark underline underline-offset-2">
                      {t('nav.signin')}
                    </Link>
                  </p>
                )}
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={reservationBusy || !reservation.reservationDate || !reservation.reservationTime || Boolean(confirmation)}
                >
                  {reservationBusy ? t('restaurants.submitting') : t('restaurants.request_reservation')}
                </Button>
              </form>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
