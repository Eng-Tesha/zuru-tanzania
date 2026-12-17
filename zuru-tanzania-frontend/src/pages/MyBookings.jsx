import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { tzs, dateShort } from '../lib/format';
import { PageLoader, EmptyState, Badge } from '../components/ui.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const toneFor = { pending: 'warn', confirmed: 'success', cancelled: 'danger', completed: 'neutral' };

export default function MyBookings() {
  const { t } = useLanguage();
  const [bookings, setBookings] = useState(null);

  useEffect(() => {
    api.get('/bookings/mine', { params: { limit: 50 } }).then((r) => setBookings(r.data.data)).catch(() => setBookings([]));
  }, []);

  if (bookings === null) return <PageLoader />;

  return (
    <div className="px-6 md:px-14 py-12 max-w-3xl mx-auto">
      <h1 className="font-display font-bold text-3xl mb-6">{t('bookings.title')}</h1>
      {bookings.length === 0 ? (
        <EmptyState title={t('bookings.empty_title')} hint={t('bookings.empty_hint')} />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <Link key={b.id} to={`/bookings/${b.id}`} className="flex items-center justify-between border border-line rounded-xl p-4 hover:border-gp hover:shadow-sm transition-all">
              <div>
                <div className="font-semibold">{b.tour.title}</div>
                <div className="text-xs text-muted mt-0.5">{b.reference} · {dateShort(b.startDate)} · {b.seats} {b.seats > 1 ? t('tour.seats') : t('tour.seat')}</div>
              </div>
              <div className="text-right">
                <div className="font-bold text-sm">{tzs(b.totalTzs)}</div>
                <Badge tone={toneFor[b.status]}>{t(`bookings.status_${b.status}`, b.status)}</Badge>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
