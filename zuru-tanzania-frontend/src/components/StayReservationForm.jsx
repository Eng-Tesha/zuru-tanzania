import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../lib/i18n.jsx';
import { tzs } from '../lib/format.js';
import { Alert, Button, Input, Select, Spinner } from './ui.jsx';

const INITIAL_BOOKING = { roomId: '', checkIn: '', checkOut: '', guests: 2, units: 1 };
const TODAY = (() => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
})();

const nextDate = (date) => {
  if (!date) return TODAY;
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
};

const numberOfNights = (checkIn, checkOut) => {
  if (!checkIn || !checkOut || checkOut <= checkIn) return 0;
  return (Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86400000;
};

export default function StayReservationForm({ stay, draft }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [roomsState, setRoomsState] = useState({ slug: stay.slug, rooms: [], loading: true, error: '' });
  const [booking, setBooking] = useState(() => (
    draft?.staySlug === stay.slug && draft.booking
      ? { ...INITIAL_BOOKING, ...draft.booking }
      : INITIAL_BOOKING
  ));
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get(`/hotels/${stay.slug}/rooms`)
      .then(({ data }) => {
        if (!alive) return;
        const rooms = data.data || [];
        setRoomsState({ slug: stay.slug, rooms, loading: false, error: '' });
        setBooking((current) => ({
          ...current,
          roomId: rooms.some((room) => room.id === current.roomId)
            ? current.roomId
            : rooms[0]?.id || '',
        }));
      })
      .catch((error) => {
        if (!alive) return;
        setRoomsState({
          slug: stay.slug,
          rooms: [],
          loading: false,
          error: apiErrorMessage(error, t('stay.rooms_load_error')),
        });
      });
    return () => { alive = false; };
  }, [stay.slug, t]);

  const currentRoomsState = roomsState.slug === stay.slug
    ? roomsState
    : { rooms: [], loading: true, error: '' };
  const selectedRoom = currentRoomsState.rooms.find((room) => room.id === booking.roomId);
  const maxGuests = selectedRoom
    ? Math.min(30, Number(selectedRoom.capacity || 30) * Number(booking.units))
    : 0;
  const maxUnits = selectedRoom
    ? Math.max(1, Math.min(10, Number(selectedRoom.totalUnits || 10)))
    : 1;
  const nights = numberOfNights(booking.checkIn, booking.checkOut);
  const total = selectedRoom && nights > 0
    ? Number(selectedRoom.pricePerNightTzs) * nights * Number(booking.units)
    : 0;
  const canReserve = Boolean(
    selectedRoom
    && booking.checkIn >= TODAY
    && booking.checkOut > booking.checkIn
    && Number(booking.guests) > 0
    && Number(booking.guests) <= maxGuests
    && stay.available !== false
  );

  const updateBooking = (field, value) => {
    setConfirmation(null);
    setBookingError('');
    setBooking((current) => {
      const next = { ...current, [field]: value };
      if (field === 'checkIn' && next.checkOut && next.checkOut <= value) {
        next.checkOut = nextDate(value);
      }
      if (field === 'roomId' || field === 'units') {
        const room = currentRoomsState.rooms.find((item) => item.id === (field === 'roomId' ? value : current.roomId));
        if (room) next.guests = Math.min(Number(current.guests), Number(room.capacity || 30) * Number(next.units));
      }
      return next;
    });
  };

  const reserve = async (event) => {
    event.preventDefault();
    setBookingError('');
    if (!user) {
      navigate('/login', {
        state: {
          from: {
            pathname: location.pathname,
            state: { stayReservationDraft: { staySlug: stay.slug, booking } },
          },
        },
      });
      return;
    }

    setBookingBusy(true);
    try {
      const { data } = await api.post('/hotels/reservations', {
        ...booking,
        guests: Number(booking.guests),
        units: Number(booking.units),
      });
      setConfirmation(data.data);
    } catch (error) {
      setBookingError(apiErrorMessage(error, t('stay.reservation_error')));
    } finally {
      setBookingBusy(false);
    }
  };

  return (
    <section aria-labelledby="stay-reservation-title" className="mt-5 border-t border-line pt-5">
      <h2 id="stay-reservation-title" className="font-display text-lg font-bold text-navy">
        {t('stay.reservation_title')}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t('stay.booking_note')}</p>

      {currentRoomsState.loading ? (
        <div className="flex items-center gap-3 py-6 text-sm text-muted">
          <Spinner />
          {t('stay.rooms_loading')}
        </div>
      ) : currentRoomsState.error ? (
        <div className="mt-4"><Alert>{currentRoomsState.error}</Alert></div>
      ) : currentRoomsState.rooms.length === 0 ? (
        <div className="mt-4"><Alert tone="info">{t('stay.no_rooms')}</Alert></div>
      ) : stay.available === false ? (
        <div className="mt-4"><Alert tone="info">{t('stay.unavailable_reservation')}</Alert></div>
      ) : (
        <form onSubmit={reserve} className="mt-4 space-y-4">
          <Select
            label={t('stay.room')}
            value={booking.roomId}
            onChange={(event) => updateBooking('roomId', event.target.value)}
          >
            {currentRoomsState.rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name} · {tzs(room.pricePerNightTzs)} / {t('hotels.per_night')}
              </option>
            ))}
          </Select>

          {selectedRoom && (
            <p className="text-xs text-muted">
              {selectedRoom.roomType} · {t('stay.up_to')} {selectedRoom.capacity} {t('stay.guests')}
              {selectedRoom.beds ? ` · ${selectedRoom.beds}` : ''}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('stay.check_in')}
              type="date"
              min={TODAY}
              required
              value={booking.checkIn}
              onChange={(event) => updateBooking('checkIn', event.target.value)}
            />
            <Input
              label={t('stay.check_out')}
              type="date"
              min={nextDate(booking.checkIn)}
              required
              value={booking.checkOut}
              onChange={(event) => updateBooking('checkOut', event.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label={t('stay.guests_count')}
              value={booking.guests}
              onChange={(event) => updateBooking('guests', Number(event.target.value))}
            >
              {Array.from({ length: Math.max(1, maxGuests) }, (_, index) => index + 1).map((count) => (
                <option key={count} value={count}>{count}</option>
              ))}
            </Select>
            <Select
              label={t('stay.rooms_count')}
              value={booking.units}
              onChange={(event) => updateBooking('units', Number(event.target.value))}
            >
              {Array.from({ length: maxUnits }, (_, index) => index + 1).map((count) => (
                <option key={count} value={count}>{count}</option>
              ))}
            </Select>
          </div>

          {nights > 0 && selectedRoom && (
            <div className="rounded-2xl bg-ivory px-4 py-3.5">
              <div className="flex items-center justify-between gap-3 text-sm text-muted">
                <span>{tzs(selectedRoom.pricePerNightTzs)} × {nights} {t('stay.nights')} × {booking.units}</span>
                <span className="font-semibold text-heading">{t('stay.estimated_total')}</span>
              </div>
              <p className="mt-1 text-right font-display text-xl font-bold text-teal-dark">{tzs(total)}</p>
            </div>
          )}

          {bookingError && <Alert>{bookingError}</Alert>}
          {confirmation && (
            <Alert tone="success">
              <p className="font-semibold">{t('stay.reservation_created')}</p>
              <p className="mt-1">{t('stay.reservation_reference')}: {confirmation.reference}</p>
              <p className="mt-1">
                {tzs(confirmation.totalTzs)} · {confirmation.checkIn} – {confirmation.checkOut}
              </p>
              <p className="mt-2 text-xs">{t('stay.payment_not_processed')}</p>
              <Link to="/bookings?tab=stays" className="mt-2 inline-block text-xs font-semibold text-teal-dark underline underline-offset-2">
                {t('bookings.view_my_bookings', 'View in My bookings')} →
              </Link>
            </Alert>
          )}
          {!user && (
            <p className="text-xs leading-relaxed text-muted">
              {t('stay.sign_in_required')}{' '}
              <Link
                to="/login"
                state={{
                  from: {
                    pathname: location.pathname,
                    state: { stayReservationDraft: { staySlug: stay.slug, booking } },
                  },
                }}
                className="font-semibold text-teal-dark underline underline-offset-2"
              >
                {t('nav.signin')}
              </Link>
            </p>
          )}
          <Button type="submit" className="w-full" disabled={bookingBusy || !canReserve}>
            {bookingBusy ? t('stay.reserving') : t('stay.reserve')}
          </Button>
        </form>
      )}
    </section>
  );
}
