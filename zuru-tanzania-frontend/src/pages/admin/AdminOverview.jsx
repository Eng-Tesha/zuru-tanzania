import { useEffect, useState } from 'react';
import api from '../../api/client';
import { tzs } from '../../lib/format';
import { PageLoader } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../lib/i18n.jsx';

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
  const { t } = useLanguage();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (user.role !== 'admin') return;
    api.get('/admin/stats').then((r) => setStats(r.data.data)).catch(() => {});
  }, [user.role]);

  if (user.role !== 'admin') {
    return <p className="text-sm text-muted">{t('admin.overview_admins_only')}</p>;
  }
  if (!stats) return <PageLoader />;

  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        <Stat label={t('admin.stat_total_users')} value={Object.values(stats.users).reduce((a, b) => a + b, 0)} />
        <Stat label={t('admin.stat_published_tours')} value={`${stats.tours.published}/${stats.tours.total}`} />
        <Stat label={t('admin.stat_confirmed_bookings')} value={stats.bookings.confirmed || 0} />
        <Stat label={t('admin.stat_total_revenue')} value={tzs(stats.revenueTzs)} />
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <h3 className="font-semibold mb-3">{t('admin.revenue_by_month')}</h3>
          {stats.revenueByMonth.length === 0 ? <p className="text-sm text-muted">{t('admin.no_revenue')}</p> : (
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
          <h3 className="font-semibold mb-3">{t('admin.top_tours')}</h3>
          {stats.topTours.length === 0 ? <p className="text-sm text-muted">{t('admin.no_bookings')}</p> : (
            <div className="space-y-2">
              {stats.topTours.map((tour) => (
                <div key={tour.id} className="flex justify-between text-sm border-b border-line pb-1.5">
                  <span>{tour.title}</span>
                  <span className="text-muted">{tour.bookings} {t('admin.bookings')} · {tour.seats} {t('admin.seats')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
