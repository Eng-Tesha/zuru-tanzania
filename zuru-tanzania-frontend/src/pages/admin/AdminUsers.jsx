import { useEffect, useState } from 'react';
import api, { apiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../lib/i18n.jsx';
import { Badge, Select, Input, PageLoader, Alert } from '../../components/ui.jsx';

export default function AdminUsers() {
  const { user: me } = useAuth();
  const { t } = useLanguage();
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get('/admin/users', { params: { limit: 100, q: q || undefined } })
    .then((r) => setUsers(r.data.data)).catch(() => setUsers([]));

  useEffect(() => { const timer = setTimeout(load, 300); return () => clearTimeout(timer); /* eslint-disable-next-line */ }, [q]);

  const setRole = async (u, role) => {
    try { await api.patch(`/admin/users/${u.id}`, { role }); load(); } catch (err) { setError(apiErrorMessage(err)); }
  };
  const toggleActive = async (u) => {
    try { await api.patch(`/admin/users/${u.id}`, { isActive: !u.isActive }); load(); } catch (err) { setError(apiErrorMessage(err)); }
  };

  if (me.role !== 'admin') return <p className="text-sm text-muted">{t('admin.users_admins_only')}</p>;
  if (!users) return <PageLoader />;

  return (
    <div>
      <div className="w-64 mb-6">
        <Input label={t('admin.search')} placeholder={t('admin.search_placeholder')} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      <div className="space-y-2">
        {users.map((u) => (
          <div key={u.id} className="flex items-center justify-between border border-line rounded-xl px-4 py-3">
            <div>
              <div className="font-semibold text-sm">{u.name} {u.id === me.id && <span className="text-xs text-muted">{t('admin.you')}</span>}</div>
              <div className="text-xs text-muted">{u.email}{u.phone ? ` · ${u.phone}` : ''}</div>
            </div>
            <div className="flex items-center gap-3">
              <Badge tone={u.isActive ? 'success' : 'danger'}>{u.isActive ? t('admin.active') : t('admin.disabled')}</Badge>
              <Select value={u.role} disabled={u.id === me.id} onChange={(e) => setRole(u, e.target.value)} className="!py-1.5 !px-2 text-xs w-28">
                {['user', 'operator', 'admin'].map((r) => <option key={r} value={r}>{t(`admin.role_${r}`, r)}</option>)}
              </Select>
              <button disabled={u.id === me.id} onClick={() => toggleActive(u)} className="text-xs text-gp font-semibold hover:underline cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed">
                {u.isActive ? t('admin.disable') : t('admin.enable')}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
