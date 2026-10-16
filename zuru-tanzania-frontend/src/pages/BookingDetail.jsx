import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { tzs, dateShort } from '../lib/format';
import { Button, Select, Input, Badge, Alert, PageLoader } from '../components/ui.jsx';

const toneFor = { pending: 'warn', confirmed: 'success', cancelled: 'danger', completed: 'neutral', successful: 'success', failed: 'danger', refunded: 'neutral' };
const METHODS = [['mpesa', 'M-Pesa'], ['tigopesa', 'Tigo Pesa'], ['airtelmoney', 'Airtel Money'], ['halopesa', 'HaloPesa']];
const isMock = import.meta.env.VITE_PAYMENT_PROVIDER !== 'selcom'; // dev helper only shown for the mock provider

export default function BookingDetail() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [method, setMethod] = useState('mpesa');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(() => {
    api.get(`/bookings/${id}`).then((r) => setBooking(r.data.data)).catch(() => setNotFound(true));
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Poll while a payment is in flight so the UI updates once the webhook confirms it.
  useEffect(() => {
    if (!booking) return;
    const hasPending = booking.payments.some((p) => p.status === 'pending');
    if (!hasPending) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [booking, load]);

  const pay = async (e) => {
    e.preventDefault();
    setError(''); setInfo(''); setBusy(true);
    try {
      const { data } = await api.post('/payments', { bookingId: id, method, phone });
      setInfo(data.message || 'Payment initiated. Approve the prompt on your phone.');
      load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not start payment'));
    } finally {
      setBusy(false);
    }
  };

  const mockComplete = async (paymentId, success) => {
    setBusy(true);
    try {
      await api.post(`/payments/${paymentId}/mock-complete`, { success });
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!confirm('Cancel this booking?')) return;
    setBusy(true);
    try {
      await api.post(`/bookings/${id}/cancel`);
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (notFound) return <div className="px-6 py-16 text-center text-muted">Booking not found.</div>;
  if (!booking) return <PageLoader />;

  const canPay = booking.status === 'pending' && !booking.payments.some((p) => p.status === 'pending' || p.status === 'successful');

  return (
    <div className="max-w-xl mx-auto px-6 py-12">
      <Link to="/bookings" className="text-sm text-gp hover:underline">← My bookings</Link>
      <div className="flex items-center justify-between mt-4 mb-1">
        <h1 className="font-display font-bold text-2xl">{booking.tour.title}</h1>
        <Badge tone={toneFor[booking.status]}>{booking.status}</Badge>
      </div>
      <p className="text-sm text-muted mb-6">{booking.reference} · {dateShort(booking.startDate)} · {booking.seats} seat{booking.seats > 1 ? 's' : ''}</p>

      <div className="border border-line rounded-xl p-5 mb-6">
        <div className="flex justify-between text-sm mb-2"><span className="text-muted">Customer</span><span>{booking.customer.name}</span></div>
        <div className="flex justify-between text-sm mb-2"><span className="text-muted">Seats</span><span>{booking.seats}</span></div>
        <div className="flex justify-between font-semibold pt-2 border-t border-line"><span>Total</span><span>{tzs(booking.totalTzs)}</span></div>
      </div>

      {booking.payments.length > 0 && (
        <div className="mb-6">
          <h3 className="font-semibold text-sm mb-2">Payments</h3>
          <div className="space-y-2">
            {booking.payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between border border-line rounded-lg px-3 py-2 text-sm">
                <span>{p.method} · {tzs(p.amountTzs)}</span>
                <div className="flex items-center gap-2">
                  <Badge tone={toneFor[p.status]}>{p.status}</Badge>
                  {isMock && p.status === 'pending' && (
                    <>
                      <button onClick={() => mockComplete(p.id, true)} className="text-xs text-green-700 font-semibold hover:underline cursor-pointer">simulate paid</button>
                      <button onClick={() => mockComplete(p.id, false)} className="text-xs text-red-700 font-semibold hover:underline cursor-pointer">simulate failed</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {info && <div className="mb-4"><Alert tone="success">{info}</Alert></div>}

      {canPay && (
        <form onSubmit={pay} className="border border-line rounded-xl p-5 mb-6 space-y-3">
          <h3 className="font-semibold text-sm">Pay with mobile money</h3>
          <Select label="Method" value={method} onChange={(e) => setMethod(e.target.value)}>
            {METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
          <Input label="Phone number" placeholder="07XX XXX XXX" required value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Button type="submit" disabled={busy} className="w-full justify-center">{busy ? 'Starting…' : `Pay ${tzs(booking.totalTzs)}`}</Button>
        </form>
      )}

      {['pending', 'confirmed'].includes(booking.status) && (
        <Button variant="danger" onClick={cancel} disabled={busy}>Cancel booking</Button>
      )}
    </div>
  );
}
