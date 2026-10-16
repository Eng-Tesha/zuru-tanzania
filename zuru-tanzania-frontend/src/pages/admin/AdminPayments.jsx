import { useEffect, useState } from 'react';
import api from '../../api/client';
import { tzs, dateShort } from '../../lib/format';
import { Badge, Select, PageLoader } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const toneFor = { pending: 'warn', successful: 'success', failed: 'danger', refunded: 'neutral' };

export default function AdminPayments() {
  const { user } = useAuth();
  const [payments, setPayments] = useState(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (user.role !== 'admin') return;
    api.get('/admin/payments', { params: { limit: 100, status: status || undefined } })
      .then((r) => setPayments(r.data.data)).catch(() => setPayments([]));
  }, [status, user.role]);

  if (user.role !== 'admin') return <p className="text-sm text-muted">Only admins view all payments.</p>;
  if (!payments) return <PageLoader />;

  return (
    <div>
      <div className="w-52 mb-6">
        <Select label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option>
          {['pending', 'successful', 'failed', 'refunded'].map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
      </div>
      {payments.length === 0 ? <p className="text-sm text-muted">No payments.</p> : (
        <div className="space-y-2">
          {payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between border border-line rounded-xl px-4 py-3">
              <div>
                <div className="font-semibold text-sm">{p.booking_reference} · {p.method}</div>
                <div className="text-xs text-muted">{p.phone} · {dateShort(p.created_at)}</div>
              </div>
              <div className="text-right">
                <div className="font-semibold text-sm">{tzs(p.amount_tzs)}</div>
                <Badge tone={toneFor[p.status]}>{p.status}</Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
