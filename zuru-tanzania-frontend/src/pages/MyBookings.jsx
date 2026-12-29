import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, {
  apiErrorMessage,
  hotels as hotelsApi,
  restaurants as restaurantsApi,
} from '../api/client.js';
import { tzs, dateShort } from '../lib/format.js';
import { Alert, Badge, Button, EmptyState, PageLoader } from '../components/ui.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const toneFor = { pending: 'warn', confirmed: 'success', cancelled: 'danger', completed: 'neutral' };
const paymentToneFor = { pending: 'warn', paid: 'success', refunded: 'info', failed: 'danger' };
const TABS = [
  { key: 'tours', labelKey: 'bookings.tab_tours', fallback: 'Tours' },
  { key: 'stays', labelKey: 'bookings.tab_stays', fallback: 'Stays' },
  { key: 'restaurants', labelKey: 'bookings.tab_restaurants', fallback: 'Restaurants' },
];

export default function MyBookings() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TABS.some((tab) => tab.key === searchParams.get('tab')) ? searchParams.get('tab') : 'tours';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [tours, setTours] = useState(null);
  const [stays, setStays] = useState(null);
  const [dining, setDining] = useState(null);
  const [errors, setErrors] = useState({ tours: '', stays: '', restaurants: '' });
  const [actionError, setActionError] = useState('');
  const [cancellingId, setCancellingId] = useState('');

  const loadAll = useCallback(() => {
    Promise.allSettled([
      api.get('/bookings/mine', { params: { limit: 50 } }),
      hotelsApi.myReservations(),
      restaurantsApi.myReservations(),
    ]).then(([toursRes, staysRes, restRes]) => {
      const nextErrors = { tours: '', stays: '', restaurants: '' };
      if (toursRes.status === 'fulfilled') {
        setTours(toursRes.value.data?.data || []);
      } else {
        setTours([]);
        nextErrors.tours = apiErrorMessage(toursRes.reason, t('bookings.load_error', 'Could not load bookings'));
      }
      if (staysRes.status === 'fulfilled') {
        setStays(staysRes.value.data?.data || []);
      } else {
        setStays([]);
        nextErrors.stays = apiErrorMessage(staysRes.reason, t('bookings.stays_load_error', 'Could not load stay reservations'));
      }
      if (restRes.status === 'fulfilled') {
        setDining(restRes.value.data?.data || []);
      } else {
        setDining([]);
        nextErrors.restaurants = apiErrorMessage(restRes.reason, t('bookings.restaurants_load_error', 'Could not load restaurant reservations'));
      }
      setErrors(nextErrors);
    });
  }, [t]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectTab = (key) => {
    setActiveTab(key);
    setActionError('');
    setSearchParams(key === 'tours' ? {} : { tab: key }, { replace: true });
  };

  const cancelStay = async (reservation) => {
    if (!confirm(t('bookings.cancel_stay_confirm', `Cancel reservation ${reservation.reference}?`))) return;
    setCancellingId(reservation.id);
    setActionError('');
    try {
      await hotelsApi.cancelReservation(reservation.id);
      setStays((prev) => prev.map((r) => (r.id === reservation.id ? { ...r, status: 'cancelled' } : r)));
    } catch (err) {
      setActionError(apiErrorMessage(err, t('bookings.cancel_error', 'Could not cancel reservation')));
    } finally {
      setCancellingId('');
    }
  };

  const cancelRestaurant = async (reservation) => {
    if (!confirm(t('bookings.cancel_restaurant_confirm', `Cancel reservation ${reservation.reference}?`))) return;
    setCancellingId(reservation.id);
    setActionError('');
    try {
      await restaurantsApi.cancelReservation(reservation.id);
      setDining((prev) => prev.map((r) => (r.id === reservation.id ? { ...r, status: 'cancelled' } : r)));
    } catch (err) {
      setActionError(apiErrorMessage(err, t('bookings.cancel_error', 'Could not cancel reservation')));
    } finally {
      setCancellingId('');
    }
  };

  if (tours === null || stays === null || dining === null) return <PageLoader />;

  const counts = { tours: tours.length, stays: stays.length, restaurants: dining.length };

  return (
    <div className="mx-auto max-w-4xl px-5 py-12 md:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-bold text-heading">{t('bookings.title', 'My bookings')}</h1>
        <Button as={Link} to="/saved" variant="outline" size="sm">
          {t('nav.saved', 'Saved')}
        </Button>
      </div>

      <div className="mb-6 flex flex-wrap gap-1 border-b border-line" role="tablist" aria-label={t('bookings.title', 'My bookings')}>
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(tab.key)}
              className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                active ? 'border-teal text-teal-dark' : 'border-transparent text-muted hover:text-heading'
              }`}
            >
              {t(tab.labelKey, tab.fallback)} ({counts[tab.key]})
            </button>
          );
        })}
      </div>

      {actionError && <div className="mb-4"><Alert>{actionError}</Alert></div>}
      {errors[activeTab] && <div className="mb-4"><Alert>{errors[activeTab]}</Alert></div>}

      {activeTab === 'tours' && (
        tours.length === 0 ? (
          <EmptyState title={t('bookings.empty_title', 'No bookings yet')} hint={t('bookings.empty_hint', 'Browse tours and book your first trip.')} />
        ) : (
          <div className="space-y-3">
            {tours.map((b) => (
              <Link
                key={b.id}
                to={`/bookings/${b.id}`}
                className="flex items-center justify-between gap-4 rounded-xl border border-line bg-white p-4 transition-all hover:border-teal hover:shadow-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-heading">{b.tour.title}</div>
                  <div className="mt-0.5 text-xs text-muted">
                    {b.reference} · {dateShort(b.startDate)} · {b.seats} {b.seats > 1 ? t('tour.seats', 'seats') : t('tour.seat', 'seat')}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-sm font-bold text-heading">{tzs(b.totalTzs)}</div>
                  <Badge tone={toneFor[b.status]}>{t(`bookings.status_${b.status}`, b.status)}</Badge>
                </div>
              </Link>
            ))}
          </div>
        )
      )}

      {activeTab === 'stays' && (
        stays.length === 0 ? (
          <div>
            <EmptyState
              title={t('bookings.stays_empty_title', 'No stay reservations yet')}
              hint={t('bookings.stays_empty_hint', 'Explore stays across Tanzania to reserve a room.')}
            />
            <div className="text-center">
              <Button as={Link} to="/stays" size="sm">{t('nav.stays', 'Stays')}</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {stays.map((r) => {
              const canCancel = r.status !== 'cancelled' && r.status !== 'completed';
              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/stays/${r.property?.slug}`}
                      className="font-semibold text-heading hover:text-teal hover:underline"
                    >
                      {r.property?.name || 'Stay'}
                    </Link>
                    <div className="mt-0.5 text-xs text-muted">
                      {r.reference} · {r.roomName} · {dateShort(r.checkIn)} – {dateShort(r.checkOut)} · {r.guests} {t('stay.guests', 'guests')} · {r.units} {t('stay.rooms_count', 'rooms').toLowerCase()}
                    </div>
                    {r.paymentStatus === 'pending' && r.status !== 'cancelled' && (
                      <p className="mt-1 text-xs text-amber-700">
                        {t('bookings.stay_payment_pending', 'Payment not yet processed')}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <div className="text-sm font-bold text-heading">{tzs(r.totalTzs)}</div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={toneFor[r.status]}>{t(`bookings.status_${r.status}`, r.status)}</Badge>
                      {r.paymentStatus && (
                        <Badge tone={paymentToneFor[r.paymentStatus] || 'neutral'}>
                          {t(`bookings.payment_${r.paymentStatus}`, r.paymentStatus)}
                        </Badge>
                      )}
                    </div>
                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === r.id}
                        onClick={() => cancelStay(r)}
                        className="cursor-pointer text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
                      >
                        {cancellingId === r.id ? t('bookings.cancelling', 'Cancelling…') : t('bookings.cancel', 'Cancel reservation')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {activeTab === 'restaurants' && (
        dining.length === 0 ? (
          <div>
            <EmptyState
              title={t('bookings.restaurants_empty_title', 'No restaurant reservations yet')}
              hint={t('bookings.restaurants_empty_hint', 'Browse restaurants to request a table.')}
            />
            <div className="text-center">
              <Button as={Link} to="/restaurants" size="sm">{t('nav.restaurants', 'Restaurants')}</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {dining.map((r) => {
              const canCancel = r.status !== 'cancelled' && r.status !== 'completed';
              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-heading">{r.restaurant?.name || 'Restaurant'}</div>
                    <div className="mt-0.5 text-xs text-muted">
                      {r.reference} · {dateShort(r.reservationDate)} · {String(r.reservationTime || '').slice(0, 5)} · {r.guests} {t('restaurants.guests', 'guests').toLowerCase()}
                    </div>
                    {r.specialRequests && (
                      <p className="mt-1 text-xs text-muted">{r.specialRequests}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <Badge tone={toneFor[r.status]}>{t(`bookings.status_${r.status}`, r.status)}</Badge>
                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === r.id}
                        onClick={() => cancelRestaurant(r)}
                        className="cursor-pointer text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
                      >
                        {cancellingId === r.id ? t('bookings.cancelling', 'Cancelling…') : t('bookings.cancel', 'Cancel reservation')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
