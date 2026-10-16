import { useEffect, useState } from 'react';
import api from '../../api/client';
import { tzs } from '../../lib/format';
import { PageLoader } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

function Stat({ label, value }) {
  return (
    <div className="border border-line rounded-xl p-4">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted mt-1">{label}</div>
    </div>
  );
}

export default function AdminOverview() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (user.role !== 'admin') return;
    api.get('/admin/stats').then((r) => setStats(r.data.data)).catch(() => {});
  }, [user.role]);

  if (user.role !== 'admin') {
    return <p className="text-sm text-muted">Overview stats are available to admins. Use the tabs above to manage your tours and bookings.</p>;
  }
  if (!stats) return <PageLoader />;

  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        <Stat label="Total users" value={Object.values(stats.users).reduce((a, b) => a + b, 0)} />
        <Stat label="Published tours" value={`${stats.tours.published}/${stats.tours.total}`} />
        <Stat label="Confirmed bookings" value={stats.bookings.confirmed || 0} />
        <Stat label="Total revenue" value={tzs(stats.revenueTzs)} />
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <h3 className="font-semibold mb-3">Revenue by month</h3>
          {stats.revenueByMonth.length === 0 ? <p className="text-sm text-muted">No revenue yet.</p> : (
            <div className="space-y-2">
              {stats.revenueByMonth.map((m) => (
                <div key={m.month} className="flex justify-between text-sm border-b border-line pb-1.5">
                  <span className="text-muted">{m.month}</span>
                  <span className="font-semibold">{tzs(m.revenueTzs)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <h3 className="font-semibold mb-3">Top tours</h3>
          {stats.topTours.length === 0 ? <p className="text-sm text-muted">No bookings yet.</p> : (
            <div className="space-y-2">
              {stats.topTours.map((t) => (
                <div key={t.id} className="flex justify-between text-sm border-b border-line pb-1.5">
                  <span>{t.title}</span>
                  <span className="text-muted">{t.bookings} bookings · {t.seats} seats</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
