import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../lib/i18n.jsx';
import { HotelCard } from './Home.jsx';

const TODAY = (() => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
})();

// Stays directory: hotels, lodges, resorts, camps... Reads GET /api/hotels.
export default function Hotels() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState(() => searchParams.get('q') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedStay, setSelectedStay] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [booking, setBooking] = useState({ roomId: '', checkIn: '', checkOut: '', guests: 2, units: 1 });
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMessage, setBookingMessage] = useState('');
  const [bookingError, setBookingError] = useState('');

  const openStay = async (stay) => {
    setSelectedStay(stay);
    setBookingMessage('');
    setBookingError('');
    setRooms([]);
    try {
      const { data } = await api.get(`/hotels/${stay.slug}/rooms`);
      setRooms(data.data || []);
      setBooking((current) => ({ ...current, roomId: data.data?.[0]?.id || '' }));
    } catch (err) {
      setBookingError(apiErrorMessage(err, 'Could not load rooms'));
    }
  };

  const reserveStay = async (event) => {
    event.preventDefault();
    setBookingError('');
    setBookingMessage('');
    if (!user) {
      navigate('/login', { state: { from: { pathname: '/stays' } } });
      return;
    }
    setBookingBusy(true);
    try {
      const { data } = await api.post('/hotels/reservations', booking);
      setBookingMessage(`Reservation ${data.data.reference} created for ${data.data.checkIn} to ${data.data.checkOut}. Payment is not yet processed.`);
    } catch (err) {
      setBookingError(apiErrorMessage(err, 'Could not create reservation'));
    } finally {
      setBookingBusy(false);
    }
  };

  useEffect(() => {
    let alive = true;
    api
      .get('/hotels', { params: q ? { q } : {} })
      .then(({ data }) => { if (alive) setItems(data.data || []); })
      .catch((err) => { if (alive) setError(apiErrorMessage(err, t('hotels.load_error'))); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, t]);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link to="/" className="text-sm font-medium text-green-700 hover:underline">
          {t('common.back_home')}
        </Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-gray-900">{t('hotels.title')}</h1>
        <p className="mt-3 max-w-2xl text-gray-600">
          {t('hotels.subtitle')}
        </p>
        <input
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setLoading(true); setError(''); }}
          placeholder={t('hotels.search_placeholder')}
          className="mt-4 w-full max-w-md rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600"
        />
      </div>

      {loading && <p className="text-gray-500">{t('hotels.loading')}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="text-gray-500">{q ? `${t('hotels.empty_for')} “${q}”.` : t('hotels.empty')}</p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((h) => (
          <div key={h.id}>
            <HotelCard h={h} />
            <button type="button" onClick={() => openStay(h)} className="mt-3 w-full rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800">
              View rooms & reserve
            </button>
          </div>
        ))}
      </div>
      {selectedStay && (
        <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm md:items-center md:p-6" role="dialog" aria-modal="true" aria-labelledby="stay-reservation-title">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-6 shadow-2xl md:rounded-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wide text-green-700">Stay reservation</p>
                <h2 id="stay-reservation-title" className="mt-1 text-2xl font-bold">{selectedStay.name}</h2>
              </div>
              <button type="button" aria-label="Close reservation" onClick={() => setSelectedStay(null)} className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-lg">×</button>
            </div>
            <form onSubmit={reserveStay} className="mt-5 space-y-4">
              <label className="block"><span className="mb-1.5 block text-xs font-medium text-muted">Room</span><select required value={booking.roomId} onChange={(e) => setBooking({ ...booking, roomId: e.target.value })} className="w-full rounded-lg border border-gray-300 px-3.5 py-3 text-sm"><option value="" disabled>Choose a room</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.name} · TSh {Number(room.pricePerNightTzs).toLocaleString()} / night</option>)}</select></label>
              <div className="grid grid-cols-2 gap-3">
                <label><span className="mb-1.5 block text-xs font-medium text-muted">Check-in</span><input required min={TODAY} type="date" value={booking.checkIn} onChange={(e) => setBooking({ ...booking, checkIn: e.target.value })} className="w-full rounded-lg border border-gray-300 px-3.5 py-3 text-sm" /></label>
                <label><span className="mb-1.5 block text-xs font-medium text-muted">Check-out</span><input required min={booking.checkIn || TODAY} type="date" value={booking.checkOut} onChange={(e) => setBooking({ ...booking, checkOut: e.target.value })} className="w-full rounded-lg border border-gray-300 px-3.5 py-3 text-sm" /></label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label><span className="mb-1.5 block text-xs font-medium text-muted">Guests</span><select value={booking.guests} onChange={(e) => setBooking({ ...booking, guests: Number(e.target.value) })} className="w-full rounded-lg border border-gray-300 px-3.5 py-3 text-sm">{[1,2,3,4,5,6,7,8].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
                <label><span className="mb-1.5 block text-xs font-medium text-muted">Rooms</span><select value={booking.units} onChange={(e) => setBooking({ ...booking, units: Number(e.target.value) })} className="w-full rounded-lg border border-gray-300 px-3.5 py-3 text-sm">{[1,2,3].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
              </div>
              {bookingError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{bookingError}</p>}
              {bookingMessage && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{bookingMessage}</p>}
              <button type="submit" disabled={bookingBusy || !booking.roomId} className="w-full rounded-lg bg-green-700 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{bookingBusy ? 'Creating reservation…' : 'Reserve stay'}</button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
