import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../../api/client';
import { tzs } from '../../lib/format';
import { Button, Input, Select, Alert, PageLoader, Badge } from '../../components/ui.jsx';
import ImageUploader from '../../components/ImageUploader.jsx';

const CATEGORIES = ['safari', 'beach', 'culture', 'hiking', 'diving', 'wildlife', 'city'];
const empty = { destinationId: '', title: '', description: '', category: 'safari', difficulty: 'easy', durationDays: 1, priceTzs: 0, maxCapacity: 12, coverImage: '' };

export default function AdminTours() {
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

  const startEdit = (t) => {
    setError('');
    setEditingId(t.id);
    setForm({
      title: t.title,
      description: t.description || '',
      category: t.category,
      difficulty: t.difficulty,
      durationDays: t.durationDays,
      priceTzs: t.priceTzs,
      maxCapacity: t.maxCapacity,
      coverImage: t.coverImage || '',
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
      setError(apiErrorMessage(err, 'Could not save the uploaded cover image'));
    }
  };

  const togglePublish = async (t) => { await api.patch(`/tours/${t.id}`, { isPublished: !t.isPublished }); load(); };
  const remove = async (t) => {
    if (!confirm(`Delete "${t.title}"? Only works with no bookings.`)) return;
    try { await api.delete(`/tours/${t.id}`); load(); } catch (err) { alert(apiErrorMessage(err)); }
  };

  if (!list) return <PageLoader />;

  return (
    <div className="grid md:grid-cols-[1fr_380px] gap-8">
      <div>
        <h2 className="font-semibold mb-3">{list.length} tour{list.length === 1 ? '' : 's'}</h2>
        <div className="space-y-2">
          {list.map((t) => (
            <div key={t.id} className="border border-line rounded-xl px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">{t.title}</div>
                  <div className="text-xs text-muted">{t.destination?.name} · {tzs(t.priceTzs)} · {t.durationDays}d</div>
                </div>
                <Badge tone={t.isPublished ? 'success' : 'neutral'}>{t.isPublished ? 'published' : 'draft'}</Badge>
              </div>
              <div className="flex items-center gap-3 mt-2">
                <Link to={`/admin/tours/${t.id}/departures`} className="text-xs text-gp font-semibold hover:underline">Departures</Link>
                <button onClick={() => togglePublish(t)} className="text-xs text-gp font-semibold hover:underline cursor-pointer">{t.isPublished ? 'Unpublish' : 'Publish'}</button>
                <button onClick={() => startEdit(t)} className="text-xs text-gp font-semibold hover:underline cursor-pointer">Edit</button>
                <button onClick={() => remove(t)} className="text-xs text-red-600 font-semibold hover:underline cursor-pointer">Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={submit} className="border border-line rounded-xl p-5 h-fit space-y-3">
        <h3 className="font-semibold">{editingId ? 'Edit tour' : 'Add tour'}</h3>
        {!editingId && (
          <Select label="Destination" required value={form.destinationId} onChange={(e) => setForm({ ...form, destinationId: e.target.value })}>
            <option value="">Select…</option>
            {destinations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        )}
        <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <label className="block">
          <span className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">Description</span>
          <textarea rows={3} className="w-full border border-line rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-gp" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <Input label="Cover image URL" value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} />
        {form.coverImage.trim() && (
          <img
            src={form.coverImage.trim()}
            alt="Cover preview"
            className="h-24 w-full rounded-lg border border-line object-cover"
          />
        )}
        {editingId && (
          <ImageUploader
            kind="tour"
            ownerId={editingId}
            title="Or upload a cover image"
            buttonLabel={form.coverImage ? 'Replace cover image' : 'Upload cover image'}
            onUploaded={onCoverUploaded}
          />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select label="Difficulty" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
            {['easy', 'moderate', 'challenging'].map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Input label="Days" type="number" min={1} value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} />
          <Input label="Price (TZS)" type="number" min={0} value={form.priceTzs} onChange={(e) => setForm({ ...form, priceTzs: e.target.value })} />
          <Input label="Capacity" type="number" min={1} value={form.maxCapacity} onChange={(e) => setForm({ ...form, maxCapacity: e.target.value })} />
        </div>
        {error && <Alert>{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create'}</Button>
          {editingId && <Button type="button" variant="outline" onClick={cancelEdit}>Cancel</Button>}
        </div>
      </form>
    </div>
  );
}
