import { useEffect, useState } from 'react';
import api, { apiErrorMessage } from '../../api/client';
import { tzs, dateShort } from '../../lib/format';
import { Badge, Select, PageLoader, Alert } from '../../components/ui.jsx';

const toneFor = { pending: 'warn', confirmed: 'success', cancelled: 'danger', completed: 'neutral' };

export default function AdminBookings() {
  const [bookings, setBookings] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get('/bookings/managed', { params: { limit: 100, status: status || undefined } })
    .then((r) => setBookings(r.data.data)).catch(() => setBookings([]));

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [status]);

  const complete = async (id) => {
    try { await api.post(`/bookings/${id}/complete`); load(); } catch (err) { setError(apiErrorMessage(err)); }
  };
  const cancel = async (id) => {
    if (!confirm('Cancel this booking?')) return;
    try { await api.post(`/bookings/${id}/cancel`); load(); } catch (err) { setError(apiErrorMessage(err)); }
  };

  if (!bookings) return <PageLoader />;

  return (
    <div>
      <div className="w-52 mb-6">
        <Select label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option>
          {['pending', 'confirmed', 'cancelled', 'completed'].map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
      </div>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {bookings.length === 0 ? <p className="text-sm text-muted">No bookings.</p> : (
        <div className="space-y-2">
          {bookings.map((b) => (
            <div key={b.id} className="border border-line rounded-xl px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">{b.tour.title} — {b.customer.name}</div>
                  <div className="text-xs text-muted">{b.reference} · {dateShort(b.startDate)} · {b.seats} seats · {tzs(b.totalTzs)}</div>
                </div>
                <Badge tone={toneFor[b.status]}>{b.status}</Badge>
              </div>
              {b.status === 'confirmed' && (
                <div className="flex gap-3 mt-2">
                  <button onClick={() => complete(b.id)} className="text-xs text-gp font-semibold hover:underline cursor-pointer">Mark completed</button>
                  <button onClick={() => cancel(b.id)} className="text-xs text-red-600 font-semibold hover:underline cursor-pointer">Cancel</button>
                </div>
              )}
              {b.status === 'pending' && (
                <div className="flex gap-3 mt-2">
                  <button onClick={() => cancel(b.id)} className="text-xs text-red-600 font-semibold hover:underline cursor-pointer">Cancel</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
