import { useEffect, useState } from 'react';
import api, { apiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Input, Alert, PageLoader, Badge } from '../../components/ui.jsx';

const empty = { name: '', region: '', description: '', coverImage: '' };

export default function AdminDestinations() {
  const { user } = useAuth();
  const [list, setList] = useState(null);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/destinations', { params: { limit: 100 } }).then((r) => setList(r.data.data)).catch(() => setList([]));
  useEffect(() => { load(); }, []);

  const startEdit = (d) => { setEditingId(d.id); setForm({ name: d.name, region: d.region, description: d.description, coverImage: d.coverImage || '' }); };
  const cancelEdit = () => { setEditingId(null); setForm(empty); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const payload = { ...form, coverImage: form.coverImage || undefined };
      if (editingId) await api.patch(`/destinations/${editingId}`, payload);
      else await api.post('/destinations', payload);
      cancelEdit();
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const togglePublish = async (d) => {
    await api.patch(`/destinations/${d.id}`, { isPublished: !d.isPublished });
    load();
  };

  const remove = async (d) => {
    if (!confirm(`Delete "${d.name}"? This only works if it has no tours.`)) return;
    try {
      await api.delete(`/destinations/${d.id}`);
      load();
    } catch (err) {
      alert(apiErrorMessage(err));
    }
  };

  if (user.role !== 'admin') return <p className="text-sm text-muted">Only admins manage destinations.</p>;
  if (!list) return <PageLoader />;

  return (
    <div className="grid md:grid-cols-[1fr_360px] gap-8">
      <div>
        <h2 className="font-semibold mb-3">{list.length} destination{list.length === 1 ? '' : 's'}</h2>
        <div className="space-y-2">
          {list.map((d) => (
            <div key={d.id} className="flex items-center justify-between border border-line rounded-xl px-4 py-3">
              <div>
                <div className="font-semibold text-sm">{d.name}</div>
                <div className="text-xs text-muted">{d.region} · {d.tourCount} tours</div>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={d.isPublished ? 'success' : 'neutral'}>{d.isPublished ? 'published' : 'draft'}</Badge>
                <button onClick={() => togglePublish(d)} className="text-xs text-gp font-semibold hover:underline cursor-pointer">{d.isPublished ? 'Unpublish' : 'Publish'}</button>
                <button onClick={() => startEdit(d)} className="text-xs text-gp font-semibold hover:underline cursor-pointer">Edit</button>
                <button onClick={() => remove(d)} className="text-xs text-red-600 font-semibold hover:underline cursor-pointer">Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={submit} className="border border-line rounded-xl p-5 h-fit space-y-3">
        <h3 className="font-semibold">{editingId ? 'Edit destination' : 'Add destination'}</h3>
        <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input label="Region" required value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} />
        <label className="block">
          <span className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">Description</span>
          <textarea rows={3} className="w-full border border-line rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-gp" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <Input label="Cover image URL" value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} />
        {error && <Alert>{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create'}</Button>
          {editingId && <Button type="button" variant="outline" onClick={cancelEdit}>Cancel</Button>}
        </div>
      </form>
    </div>
  );
}
