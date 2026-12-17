import { useCallback, useEffect, useState } from 'react';
import api, { apiErrorMessage, payments as paymentsApi } from '../../api/client';
import { tzs, dateShort } from '../../lib/format';
import { useLanguage } from '../../lib/i18n.jsx';
import { Badge, Select, PageLoader, Alert, Button } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const toneFor = { pending: 'warn', successful: 'success', failed: 'danger', refunded: 'neutral' };

export default function AdminPayments() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [payments, setPayments] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [refundingId, setRefundingId] = useState(null);

  const load = useCallback(() => api.get('/admin/payments', { params: { limit: 100, status: status || undefined } })
    .then((r) => {
      setPayments(r.data.data || []);
      setError('');
    })
    .catch((err) => {
      setPayments([]);
      setError(apiErrorMessage(err, t('admin.load_payments_error')));
    }), [status, t]);

  useEffect(() => {
    if (user.role !== 'admin') return;
    load();
  }, [load, user.role]);

  const refund = async (p) => {
    const reason = window.prompt(
      `${t('admin.refund')} ${tzs(p.amount_tzs)} → ${p.phone || t('admin.the_customer')}? ${t('admin.optional_reason')}:`,
      ''
    );
    if (reason === null) return;
    if (!window.confirm(`${t('admin.confirm_refund')} ${tzs(p.amount_tzs)} ${t('common.for')} ${p.booking_reference}?`)) return;

    setRefundingId(p.id);
    setError(''); setInfo('');
    try {
      const { data } = await paymentsApi.refund(p.id, reason.trim() || undefined);
      setInfo(
        data?.alreadyRefunded
          ? t('admin.already_refunded')
          : (data?.message || t('admin.refund_processed'))
      );
      load();
    } catch (err) {
      setError(apiErrorMessage(err, t('admin.refund_error')));
    } finally {
      setRefundingId(null);
    }
  };

  if (user.role !== 'admin') return <p className="text-sm text-muted">{t('admin.payments_admins_only')}</p>;
  if (!payments) return <PageLoader />;

  return (
    <div>
      <div className="w-52 mb-6">
        <Select
          label={t('admin.filter_status')}
          value={status}
          onChange={(e) => { setStatus(e.target.value); setError(''); setInfo(''); }}
        >
          <option value="">{t('admin.all')}</option>
          {['pending', 'successful', 'failed', 'refunded'].map((s) => <option key={s} value={s}>{t(`payments.status_${s}`, s)}</option>)}
        </Select>
      </div>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {info && <div className="mb-4"><Alert tone="success">{info}</Alert></div>}
      {payments.length === 0 ? <p className="text-sm text-muted">{t('admin.no_payments')}</p> : (
        <div className="space-y-2">
          {payments.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border border-line rounded-xl px-4 py-3">
              <div>
                <div className="font-semibold text-sm">{p.booking_reference} · {p.method}</div>
                <div className="text-xs text-muted">
                  {p.phone} · {dateShort(p.created_at)}{p.provider ? ` · ${p.provider}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="font-semibold text-sm">{tzs(p.amount_tzs)}</div>
                  <Badge tone={toneFor[p.status]}>{t(`payments.status_${p.status}`, p.status)}</Badge>
                </div>
                {p.status === 'successful' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={refundingId === p.id}
                    onClick={() => refund(p)}
                  >
                    {refundingId === p.id ? t('admin.refunding') : t('admin.refund')}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
