import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../../api/client';
import { tzs } from '../../lib/format';
import { useLanguage } from '../../lib/i18n.jsx';
import { Button, Input, Select, Alert, PageLoader, Badge } from '../../components/ui.jsx';
import ImageUploader from '../../components/ImageUploader.jsx';

const CATEGORIES = ['safari', 'beach', 'culture', 'hiking', 'diving', 'wildlife', 'city'];
const DIFFICULTIES = ['easy', 'moderate', 'challenging'];
const empty = { destinationId: '', title: '', description: '', category: 'safari', difficulty: 'easy', durationDays: 1, priceTzs: 0, maxCapacity: 12, coverImage: '' };

export default function AdminTours() {
  const { t } = useLanguage();
  const [list, setList] = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/tours', { params: { limit: 100 } }).then((r) => setList(r.data.data)).catch(() => setList([]));
  useEffect(() => {
    load();
    api.get('/destinations', { params: { limit: 100 } }).then((r) => setDestinations(r.data.data)).catch(() => {});
  }, []);

  const startEdit = (tour) => {
    setError('');
    setEditingId(tour.id);
    setForm({
      title: tour.title,
      description: tour.description || '',
      category: tour.category,
      difficulty: tour.difficulty,
      durationDays: tour.durationDays,
      priceTzs: tour.priceTzs,
      maxCapacity: tour.maxCapacity,
      coverImage: tour.coverImage || '',
    });
  };
  const cancelEdit = () => { setEditingId(null); setForm(empty); setError(''); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        durationDays: Number(form.durationDays),
        priceTzs: Number(form.priceTzs),
        maxCapacity: Number(form.maxCapacity),
        coverImage: form.coverImage.trim() || undefined,
      };
      if (editingId) {
        delete payload.destinationId;
        await api.patch(`/tours/${editingId}`, payload);
      } else {
        await api.post('/tours', payload);
      }
      cancelEdit();
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onCoverUploaded = async (urls) => {
    const url = urls[0];
    if (!url || !editingId) return;
    setError('');
    try {
      await api.patch(`/tours/${editingId}`, { coverImage: url });
      setForm((f) => ({ ...f, coverImage: url }));
      load();
    } catch (err) {
      setError(apiErrorMessage(err, t('admin.cover_save_error')));
    }
  };

  const togglePublish = async (tour) => { await api.patch(`/tours/${tour.id}`, { isPublished: !tour.isPublished }); load(); };
  const remove = async (tour) => {
    if (!confirm(`${t('admin.delete_tour_q')} "${tour.title}"? ${t('admin.delete_tour_hint')}`)) return;
    try { await api.delete(`/tours/${tour.id}`); load(); } catch (err) { alert(apiErrorMessage(err)); }
  };

  if (!list) return <PageLoader />;

  return (
    <div className="grid md:grid-cols-[1fr_380px] gap-8">
      <div>
        <h2 className="font-semibold mb-3">{list.length} {list.length === 1 ? t('admin.tour_one') : t('admin.tour_many')}</h2>
        <div className="space-y-2">
          {list.map((tour) => (
            <div key={tour.id} className="border border-line rounded-xl px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">{tour.title}</div>
                  <div className="text-xs text-muted">{tour.destination?.name} · {tzs(tour.priceTzs)} · {tour.durationDays}d</div>
                </div>
                <Badge tone={tour.isPublished ? 'success' : 'neutral'}>{tour.isPublished ? t('admin.published') : t('admin.draft')}</Badge>
              </div>
              <div className="flex items-center gap-3 mt-2">
                <Link to={`/admin/tours/${tour.id}/departures`} className="text-xs text-gp font-semibold hover:underline">{t('admin.departures')}</Link>
                <button onClick={() => togglePublish(tour)} className="text-xs text-gp font-semibold hover:underline cursor-pointer">{tour.isPublished ? t('admin.unpublish') : t('admin.publish')}</button>
                <button onClick={() => startEdit(tour)} className="text-xs text-gp font-semibold hover:underline cursor-pointer">{t('admin.edit')}</button>
                <button onClick={() => remove(tour)} className="text-xs text-red-600 font-semibold hover:underline cursor-pointer">{t('admin.delete')}</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={submit} className="border border-line rounded-xl p-5 h-fit space-y-3">
        <h3 className="font-semibold">{editingId ? t('admin.edit_tour') : t('admin.add_tour')}</h3>
        {!editingId && (
          <Select label={t('admin.destination')} required value={form.destinationId} onChange={(e) => setForm({ ...form, destinationId: e.target.value })}>
            <option value="">{t('admin.select')}</option>
            {destinations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        )}
        <Input label={t('admin.title')} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <label className="block">
          <span className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">{t('admin.description')}</span>
          <textarea rows={3} className="w-full border border-line rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-gp" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <Input label={t('admin.cover_url')} value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} />
        {form.coverImage.trim() && (
          <img
            src={form.coverImage.trim()}
            alt={t('admin.cover_preview')}
            className="h-24 w-full rounded-lg border border-line object-cover"
          />
        )}
        {editingId && (
          <ImageUploader
            kind="tour"
            ownerId={editingId}
            title={t('admin.upload_cover_title')}
            buttonLabel={form.coverImage ? t('admin.replace_cover') : t('admin.upload_cover')}
            onUploaded={onCoverUploaded}
          />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Select label={t('admin.category')} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t(`admin.category_${c}`, c)}</option>)}
          </Select>
          <Select label={t('admin.difficulty')} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
            {DIFFICULTIES.map((d) => <option key={d} value={d}>{t(`admin.difficulty_${d}`, d)}</option>)}
          </Select>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Input label={t('admin.days')} type="number" min={1} value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} />
          <Input label={t('admin.price_tzs')} type="number" min={0} value={form.priceTzs} onChange={(e) => setForm({ ...form, priceTzs: e.target.value })} />
          <Input label={t('admin.capacity')} type="number" min={1} value={form.maxCapacity} onChange={(e) => setForm({ ...form, maxCapacity: e.target.value })} />
        </div>
        {error && <Alert>{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{busy ? t('admin.saving') : editingId ? t('admin.save_changes') : t('admin.create')}</Button>
          {editingId && <Button type="button" variant="outline" onClick={cancelEdit}>{t('common.cancel')}</Button>}
        </div>
      </form>
    </div>
  );
}
