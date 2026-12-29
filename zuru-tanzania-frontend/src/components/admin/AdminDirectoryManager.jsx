import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiErrorMessage } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../lib/i18n.jsx';
import { Alert, Badge, Button, Input, PageLoader, Select, Textarea } from '../ui.jsx';

const DEFAULT_LIST_PARAMS = { limit: 100 };

function buildEmptyForm(fields) {
  const form = {};
  for (const field of fields) {
    if (field.defaultValue !== undefined) form[field.name] = field.defaultValue;
    else if (field.type === 'checkbox') form[field.name] = false;
    else form[field.name] = '';
  }
  return form;
}

function defaultToForm(item, fields) {
  const form = {};
  for (const field of fields) {
    const raw = item[field.name];
    if (field.type === 'tags') {
      form[field.name] = Array.isArray(raw) ? raw.join(', ') : '';
    } else if (field.type === 'checkbox') {
      form[field.name] = Boolean(raw);
    } else if (field.type === 'date' && raw) {
      form[field.name] = String(raw).slice(0, 10);
    } else {
      form[field.name] = raw ?? '';
    }
  }
  return form;
}

function buildPayload(form, fields) {
  const payload = {};
  for (const field of fields) {
    const raw = form[field.name];
    if (field.type === 'checkbox') {
      payload[field.name] = Boolean(raw);
      continue;
    }
    if (field.type === 'tags') {
      const values = String(raw || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (values.length || field.sendEmptyArray) payload[field.name] = values;
      continue;
    }
    if (field.type === 'number') {
      if (raw === '' || raw === null || raw === undefined) continue;
      const num = Number(raw);
      if (!Number.isNaN(num)) payload[field.name] = num;
      continue;
    }
    const text = String(raw ?? '').trim();
    if (text === '' && !field.required) continue;
    payload[field.name] = text;
  }
  return payload;
}

export default function AdminDirectoryManager({
  apiClient,
  singularLabel,
  pluralLabel,
  fields,
  getTitle,
  getSubtitle,
  getBadge,
  toForm,
  renderExtraForm,
  listParams = DEFAULT_LIST_PARAMS,
}) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [items, setItems] = useState(null);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(() => buildEmptyForm(fields));
  const [editingItem, setEditingItem] = useState(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoadError('');
    return apiClient.list(listParams)
      .then((res) => setItems(res.data?.data || []))
      .catch((err) => {
        setItems([]);
        setLoadError(apiErrorMessage(err, `Could not load ${pluralLabel}`));
      });
  }, [apiClient, listParams, pluralLabel]);

  useEffect(() => {
    if (user.role !== 'admin') return undefined;
    let alive = true;
    apiClient.list(listParams)
      .then((res) => {
        if (alive) {
          setItems(res.data?.data || []);
          setLoadError('');
        }
      })
      .catch((err) => {
        if (alive) {
          setItems([]);
          setLoadError(apiErrorMessage(err, `Could not load ${pluralLabel}`));
        }
      });
    return () => { alive = false; };
  }, [user.role, apiClient, listParams, pluralLabel]);

  const filteredItems = useMemo(() => {
    if (!items) return [];
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) => {
      const hay = `${getTitle(item)} ${getSubtitle ? getSubtitle(item) : ''}`.toLowerCase();
      return hay.includes(term);
    });
  }, [items, search, getTitle, getSubtitle]);

  if (user.role !== 'admin') {
    return (
      <p className="text-sm text-muted">
        {t('admin.admins_only', 'Only admins can manage this directory.')}
      </p>
    );
  }

  if (items === null) return <PageLoader />;

  const startEdit = (item) => {
    setError('');
    setEditingItem(item);
    setForm(toForm ? toForm(item) : defaultToForm(item, fields));
  };

  const cancelEdit = () => {
    setEditingItem(null);
    setForm(buildEmptyForm(fields));
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = buildPayload(form, fields);
      if (editingItem) {
        await apiClient.update(editingItem.id, payload);
      } else {
        await apiClient.create(payload);
      }
      cancelEdit();
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item) => {
    if (!confirm(`${t('admin.delete', 'Delete')} "${getTitle(item)}"?`)) return;
    setError('');
    try {
      await apiClient.delete(item.id);
      if (editingItem?.id === item.id) cancelEdit();
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">
            {filteredItems.length} {filteredItems.length === 1 ? singularLabel : pluralLabel}
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${pluralLabel}…`}
            className="w-full max-w-xs rounded-input border border-line bg-white px-3.5 py-2 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20"
          />
        </div>

        {loadError && <div className="mb-4"><Alert>{loadError}</Alert></div>}

        <div className="space-y-2">
          {filteredItems.length === 0 ? (
            <p className="rounded-xl border border-line bg-white px-4 py-8 text-center text-sm text-muted">
              No {pluralLabel} found.
            </p>
          ) : (
            filteredItems.map((item) => {
              const badge = getBadge ? getBadge(item) : null;
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-heading">{getTitle(item)}</div>
                    {getSubtitle && (
                      <div className="truncate text-xs text-muted">{getSubtitle(item)}</div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {badge && <Badge tone={badge.tone || 'neutral'}>{badge.label}</Badge>}
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="cursor-pointer text-xs font-semibold text-teal-dark hover:underline"
                    >
                      {t('admin.edit', 'Edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(item)}
                      className="cursor-pointer text-xs font-semibold text-red-600 hover:underline"
                    >
                      {t('admin.delete', 'Delete')}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <form onSubmit={submit} className="h-fit space-y-3 rounded-xl border border-line bg-white p-5">
        <h3 className="font-semibold text-heading">
          {editingItem ? `Edit ${singularLabel}` : `Add ${singularLabel}`}
        </h3>

        {fields.map((field) => {
          const value = form[field.name];
          if (field.type === 'select') {
            return (
              <Select
                key={field.name}
                label={field.label}
                required={field.required}
                value={value}
                onChange={(e) => setForm((f) => ({ ...f, [field.name]: e.target.value }))}
              >
                {!field.required && <option value="">Select…</option>}
                {field.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </Select>
            );
          }
          if (field.type === 'textarea') {
            return (
              <Textarea
                key={field.name}
                label={field.label}
                required={field.required}
                rows={field.rows || 3}
                value={value}
                onChange={(e) => setForm((f) => ({ ...f, [field.name]: e.target.value }))}
              />
            );
          }
          if (field.type === 'checkbox') {
            return (
              <label key={field.name} className="flex cursor-pointer items-center gap-2 pt-1 text-sm text-charcoal">
                <input
                  type="checkbox"
                  checked={Boolean(value)}
                  onChange={(e) => setForm((f) => ({ ...f, [field.name]: e.target.checked }))}
                  className="h-4 w-4 rounded border-line text-teal focus:ring-teal"
                />
                <span>{field.label}</span>
              </label>
            );
          }
          return (
            <Input
              key={field.name}
              label={field.label}
              type={field.type === 'tags' ? 'text' : (field.type || 'text')}
              required={field.required}
              min={field.min}
              max={field.max}
              step={field.step}
              placeholder={field.placeholder}
              value={value}
              onChange={(e) => setForm((f) => ({ ...f, [field.name]: e.target.value }))}
            />
          );
        })}

        {renderExtraForm && editingItem && renderExtraForm(editingItem, { reload: load, setError })}

        {error && <Alert>{error}</Alert>}

        <div className="flex gap-2 pt-1">
          <Button type="submit" disabled={busy}>
            {busy ? t('admin.saving', 'Saving…') : editingItem ? t('admin.save_changes', 'Save changes') : t('admin.create', 'Create')}
          </Button>
          {editingItem && (
            <Button type="button" variant="outline" onClick={cancelEdit}>
              {t('common.cancel', 'Cancel')}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
