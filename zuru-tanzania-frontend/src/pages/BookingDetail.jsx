import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { useConfig } from '../context/ConfigContext.jsx';
import { tzs, dateShort } from '../lib/format';
import { useLanguage } from '../lib/i18n.jsx';
import { Button, Select, Input, Badge, Alert, PageLoader } from '../components/ui.jsx';

const toneFor = { pending: 'warn', confirmed: 'success', cancelled: 'danger', completed: 'neutral', successful: 'success', failed: 'danger', refunded: 'neutral' };
const METHODS = [['mpesa', 'M-Pesa'], ['tigopesa', 'Tigo Pesa'], ['airtelmoney', 'Airtel Money'], ['halopesa', 'HaloPesa']];

export default function BookingDetail() {
  const { id } = useParams();
  const { config } = useConfig();
  const { t } = useLanguage();
  const [booking, setBooking] = useState(null);
  const [method, setMethod] = useState('mpesa');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const provider = config?.payments?.provider;
  const mockCheckoutEnabled = Boolean(config?.payments?.mockCheckoutEnabled);
  const isMockProvider = provider === 'mock';

  const load = useCallback(({ silent = false } = {}) => api.get(`/bookings/${id}`)
    .then((r) => {
      setBooking(r.data.data);
    })
    .catch((err) => {
      if (err?.response?.status === 404) setNotFound(true);
      else if (!silent) setError((prev) => prev || apiErrorMessage(err, t('booking.load_error')));
    }), [id, t]);

  useEffect(() => { load(); }, [load]);

  const hasPending = Boolean(booking?.payments?.some((p) => p.status === 'pending'));

  // Poll while a payment is in flight so the UI updates once the webhook confirms it.
  useEffect(() => {
    if (!hasPending) return undefined;
    const timer = setInterval(() => load({ silent: true }), 3000);
    return () => clearInterval(timer);
  }, [hasPending, load]);

  const pay = async (e) => {
    e.preventDefault();
    setError(''); setInfo(''); setCheckoutUrl(''); setBusy(true);
    try {
      const { data } = await api.post('/payments', { bookingId: id, method, phone });
      setInfo(data.message || t('booking.pay_started'));
      if (data.checkoutUrl) {
        setCheckoutUrl(data.checkoutUrl);
        window.open(data.checkoutUrl, '_blank', 'noopener,noreferrer');
      }
      load({ silent: true });
    } catch (err) {
      setError(apiErrorMessage(err, t('booking.pay_error')));
    } finally {
      setBusy(false);
    }
  };

  const refreshPayment = async (paymentId) => {
    setBusy(true); setError(''); setInfo('');
    try {
      const { data } = await api.post(`/payments/${paymentId}/refresh`);
      setInfo(data.message || t('booking.refreshed'));
      load({ silent: true });
    } catch (err) {
      setError(apiErrorMessage(err, t('booking.refresh_error')));
    } finally {
      setBusy(false);
    }
  };

  const mockComplete = async (paymentId, success) => {
    setBusy(true);
    try {
      await api.post(`/payments/${paymentId}/mock-complete`, { success });
      load({ silent: true });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!confirm(t('booking.cancel_confirm'))) return;
    setBusy(true);
    try {
      await api.post(`/bookings/${id}/cancel`);
      load({ silent: true });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (notFound) return <div className="px-6 py-16 text-center text-muted">{t('booking.not_found')}</div>;
  if (!booking) return <PageLoader />;

  const payments = booking.payments || [];
  const canPay = booking.status === 'pending' && !payments.some((p) => p.status === 'pending' || p.status === 'successful');
  const payAmount = booking.depositTzs != null ? booking.depositTzs : booking.totalTzs;

  return (
    <div className="max-w-xl mx-auto px-6 py-12">
      <Link to="/bookings" className="text-sm text-gp hover:underline">{t('booking.back')}</Link>
      <div className="flex items-center justify-between mt-4 mb-1">
        <h1 className="font-display font-bold text-2xl">{booking.tour.title}</h1>
        <Badge tone={toneFor[booking.status]}>{t(`bookings.status_${booking.status}`, booking.status)}</Badge>
      </div>
      <p className="text-sm text-muted mb-6">{booking.reference} · {dateShort(booking.startDate)} · {booking.seats} {booking.seats > 1 ? t('tour.seats') : t('tour.seat')}</p>

      <div className="border border-line rounded-xl p-5 mb-6">
        <div className="flex justify-between text-sm mb-2"><span className="text-muted">{t('booking.customer')}</span><span>{booking.customer.name}</span></div>
        <div className="flex justify-between text-sm mb-2"><span className="text-muted">{t('booking.seats')}</span><span>{booking.seats}</span></div>
        {booking.discountTzs > 0 && (
          <div className="flex justify-between text-sm mb-2"><span className="text-muted">{t('booking.discount')}</span><span>−{tzs(booking.discountTzs)}</span></div>
        )}
        <div className="flex justify-between text-sm mb-2 pt-2 border-t border-line"><span className="text-muted">{t('booking.total')}</span><span>{tzs(booking.totalTzs)}</span></div>
        <div className="flex justify-between text-sm mb-2"><span className="text-muted">{t('booking.amount_paid')}</span><span>{tzs(booking.amountPaidTzs || 0)}</span></div>
        {booking.amountDueTzs > 0 && (
          <div className="flex justify-between text-sm mb-2"><span className="text-muted">{t('booking.amount_due')}</span><span>{tzs(booking.amountDueTzs)}</span></div>
        )}
        {booking.depositTzs != null && (
          <div className="flex justify-between text-sm"><span className="text-muted">{t('booking.deposit')}</span><span>{tzs(booking.depositTzs)}</span></div>
        )}
      </div>

      {payments.length > 0 && (
        <div className="mb-6">
          <h3 className="font-semibold text-sm mb-2">{t('booking.payments')}</h3>
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border border-line rounded-lg px-3 py-2 text-sm">
                <div>
                  <div>{p.method} · {tzs(p.amountTzs)}</div>
                  {p.refundRef && <div className="text-xs text-muted">{t('booking.refund_ref')} {p.refundRef}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={toneFor[p.status]}>{t(`payments.status_${p.status}`, p.status)}</Badge>
                  {p.status === 'pending' && provider && !isMockProvider && (
                    <button onClick={() => refreshPayment(p.id)} disabled={busy} className="text-xs text-gp font-semibold hover:underline cursor-pointer disabled:opacity-50">{t('booking.refresh_status')}</button>
                  )}
                  {mockCheckoutEnabled && p.status === 'pending' && (
                    <>
                      <button onClick={() => mockComplete(p.id, true)} className="text-xs text-green-700 font-semibold hover:underline cursor-pointer">{t('booking.simulate_paid')}</button>
                      <button onClick={() => mockComplete(p.id, false)} className="text-xs text-red-700 font-semibold hover:underline cursor-pointer">{t('booking.simulate_failed')}</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {info && (
        <div className="mb-4 space-y-2">
          <Alert tone="success">{info}</Alert>
          {checkoutUrl && (
            <a href={checkoutUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-gp hover:underline">
              {t('booking.checkout_open')}
            </a>
          )}
        </div>
      )}

      {canPay && (
        <form onSubmit={pay} className="border border-line rounded-xl p-5 mb-6 space-y-3">
          <h3 className="font-semibold text-sm">{t('booking.pay_title')}</h3>
          <Select label={t('booking.method')} value={method} onChange={(e) => setMethod(e.target.value)}>
            {METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
          <Input label={t('booking.phone')} placeholder="07XX XXX XXX" required value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Button type="submit" disabled={busy} className="w-full justify-center">{busy ? t('booking.starting') : `${t('booking.pay')} ${tzs(payAmount)}`}</Button>
        </form>
      )}

      {['pending', 'confirmed'].includes(booking.status) && (
        <Button variant="danger" onClick={cancel} disabled={busy}>{t('booking.cancel_booking')}</Button>
      )}
    </div>
  );
}
