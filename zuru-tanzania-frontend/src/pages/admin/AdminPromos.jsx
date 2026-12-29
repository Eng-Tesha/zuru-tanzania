import { useCallback, useEffect, useState } from 'react';
import { apiErrorMessage, promos as promosApi } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../lib/i18n.jsx';
import { dateShort, tzs } from '../../lib/format.js';
import { Alert, Badge, Button, Input, PageLoader, Select } from '../../components/ui.jsx';

const EMPTY = {
  code: '',
  description: '',
  discountType: 'percent',
  discountValue: '',
  minTotalTzs: '',
  maxRedemptions: '',
  startsAt: '',
  expiresAt: '',
  isActive: true,
};

export default function AdminPromos() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [list, setList] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => (
    promosApi.list()
      .then((res) => setList(res.data?.data || []))
      .catch((err) => {
        setList([]);
        setError(apiErrorMessage(err, 'Could not load promo codes'));
      })
  ), []);

  useEffect(() => {
    if (user.role === 'admin') load();
  }, [user.role, load]);

  if (user.role !== 'admin') {
    return <p className="text-sm text-muted">{t('admin.admins_only', 'Only admins can manage promo codes.')}</p>;
  }
  if (list === null) return <PageLoader />;

  const startEdit = (p) => {
    setError('');
    setEditingId(p.id);
    setForm({
      code: p.code || '',
      description: p.description || '',
      discountType: p.discountType || 'percent',
      discountValue: p.discountValue ?? '',
      minTotalTzs: p.minTotalTzs ?? '',
      maxRedemptions: p.maxRedemptions ?? '',
      startsAt: p.startsAt ? String(p.startsAt).slice(0, 10) : '',
      expiresAt: p.expiresAt ? String(p.expiresAt).slice(0, 10) : '',
      isActive: p.isActive !== false,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY);
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim() || undefined,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        ...(form.minTotalTzs !== '' ? { minTotalTzs: Number(form.minTotalTzs) } : {}),
        ...(form.maxRedemptions !== '' ? { maxRedemptions: Number(form.maxRedemptions) } : {}),
        ...(form.startsAt ? { startsAt: form.startsAt } : {}),
        ...(form.expiresAt ? { expiresAt: form.expiresAt } : {}),
        ...(editingId ? { isActive: Boolean(form.isActive) } : {}),
      };
      if (editingId) await promosApi.update(editingId, payload);
      else await promosApi.create(payload);
      cancelEdit();
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (p) => {
    setError('');
    try {
      await promosApi.update(p.id, { isActive: !p.isActive });
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  const remove = async (p) => {
    if (!confirm(`Delete promo code "${p.code}"?`)) return;
    setError('');
    try {
      await promosApi.delete(p.id);
      if (editingId === p.id) cancelEdit();
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div>
        <h2 className="mb-3 font-semibold">{list.length} {list.length === 1 ? 'promo code' : 'promo codes'}</h2>
        {error && !editingId && <div className="mb-3"><Alert>{error}</Alert></div>}
        <div className="space-y-2">
          {list.length === 0 ? (
            <p className="rounded-xl border border-line bg-white px-4 py-8 text-center text-sm text-muted">
              No promo codes yet.
            </p>
          ) : (
            list.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-heading">{p.code}</span>
                    <Badge tone={p.isActive ? 'success' : 'neutral'}>{p.isActive ? 'active' : 'inactive'}</Badge>
                    <Badge tone="teal">
                      {p.discountType === 'percent' ? `${p.discountValue}% off` : `${tzs(p.discountValue)} off`}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-xs text-muted">
                    {p.description || 'No description'} · Used {p.redemptions ?? 0}
                    {p.maxRedemptions != null ? ` / ${p.maxRedemptions}` : ''}
                    {p.expiresAt ? ` · Expires ${dateShort(p.expiresAt)}` : ''}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleActive(p)}
                    className="cursor-pointer text-xs font-semibold text-navy hover:underline"
                  >
                    {p.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(p)}
                    className="cursor-pointer text-xs font-semibold text-teal-dark hover:underline"
                  >
                    {t('admin.edit', 'Edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(p)}
                    className="cursor-pointer text-xs font-semibold text-red-600 hover:underline"
                  >
                    {t('admin.delete', 'Delete')}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <form onSubmit={submit} className="h-fit space-y-3 rounded-xl border border-line bg-white p-5">
        <h3 className="font-semibold text-heading">{editingId ? 'Edit promo code' : 'Add promo code'}</h3>
        <Input
          label="Code"
          required
          placeholder="ZURU10"
          value={form.code}
          onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
        />
        <Input
          label="Description"
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
        />
        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Discount type"
            value={form.discountType}
            onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value }))}
          >
            <option value="percent">Percent (%)</option>
            <option value="fixed">Fixed (TZS)</option>
          </Select>
          <Input
            label="Value"
            type="number"
            required
            min="0.01"
            step="any"
            value={form.discountValue}
            onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Min total (TZS)"
            type="number"
            min="0"
            value={form.minTotalTzs}
            onChange={(e) => setForm((f) => ({ ...f, minTotalTzs: e.target.value }))}
          />
          <Input
            label="Max uses"
            type="number"
            min="1"
            value={form.maxRedemptions}
            onChange={(e) => setForm((f) => ({ ...f, maxRedemptions: e.target.value }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Starts at"
            type="date"
            value={form.startsAt}
            onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))}
          />
          <Input
            label="Expires at"
            type="date"
            value={form.expiresAt}
            onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
          />
        </div>
        {editingId && (
          <label className="flex cursor-pointer items-center gap-2 pt-1 text-sm text-charcoal">
            <input
              type="checkbox"
              checked={Boolean(form.isActive)}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              className="h-4 w-4 rounded border-line text-teal"
            />
            <span>Active</span>
          </label>
        )}
        {error && <Alert>{error}</Alert>}
        <div className="flex gap-2 pt-1">
          <Button type="submit" disabled={busy}>
            {busy ? t('admin.saving', 'Saving…') : editingId ? t('admin.save_changes', 'Save changes') : t('admin.create', 'Create')}
          </Button>
          {editingId && (
            <Button type="button" variant="outline" onClick={cancelEdit}>
              {t('common.cancel', 'Cancel')}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
