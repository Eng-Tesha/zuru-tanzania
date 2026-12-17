import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../../api/client';
import { dateShort, tzs } from '../../lib/format';
import { useLanguage } from '../../lib/i18n.jsx';
import { Button, Input, Alert, PageLoader } from '../../components/ui.jsx';

export default function AdminTourDepartures() {
  const { id } = useParams();
  const { t } = useLanguage();
  const [tour, setTour] = useState(null);
  const [departures, setDepartures] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [capacity, setCapacity] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    api.get(`/tours/${id}`).then((r) => { setTour(r.data.data); setDepartures(r.data.data.departures); }).catch(() => {});
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const addDeparture = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api.post(`/tours/${id}/departures`, { startDate, capacity: capacity ? Number(capacity) : undefined });
      setStartDate(''); setCapacity('');
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const removeDeparture = async (depId) => {
    if (!confirm(t('admin.remove_departure_confirm'))) return;
    try {
      await api.delete(`/tours/${id}/departures/${depId}`);
      load();
    } catch (err) {
      alert(apiErrorMessage(err));
    }
  };

  if (!tour || !departures) return <PageLoader />;

  return (
    <div className="max-w-xl">
      <Link to="/admin/tours" className="text-sm text-gp hover:underline">{t('admin.all_tours')}</Link>
      <h2 className="font-display font-bold text-2xl mt-2 mb-6">{tour.title} {t('admin.departures_dash')}</h2>

      <form onSubmit={addDeparture} className="border border-line rounded-xl p-4 mb-6 flex items-end gap-3 flex-wrap">
        <Input label={t('admin.start_date')} type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        <Input label={t('admin.capacity_optional')} type="number" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        <Button type="submit" disabled={busy}>{busy ? t('admin.adding') : t('admin.add_departure')}</Button>
      </form>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <div className="space-y-2">
        {departures.length === 0 ? <p className="text-sm text-muted">{t('admin.no_departures')}</p> : departures.map((d) => (
          <div key={d.id} className="flex items-center justify-between border border-line rounded-xl px-4 py-3">
            <div className="text-sm">
              <span className="font-semibold">{dateShort(d.startDate)}</span>
              <span className="text-muted ml-2">{d.capacity - d.seatsLeft}/{d.capacity} {t('admin.booked')} · {tzs(d.priceTzs)}</span>
            </div>
            <button onClick={() => removeDeparture(d.id)} className="text-xs text-red-600 font-semibold hover:underline cursor-pointer">{t('admin.remove')}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
