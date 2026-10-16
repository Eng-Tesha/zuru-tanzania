import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api, { apiErrorMessage } from '../api/client';
import { Input, Button, Alert, Badge } from '../components/ui.jsx';

export default function Profile() {
  const { user, refreshMe } = useAuth();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      await api.patch('/auth/me', form);
      await refreshMe();
      setMsg({ type: 'success', text: 'Profile updated.' });
    } catch (err) {
      setMsg({ type: 'error', text: apiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwBusy(true); setPwMsg({ type: '', text: '' });
    try {
      await api.post('/auth/change-password', pw);
      setPw({ currentPassword: '', newPassword: '' });
      setPwMsg({ type: 'success', text: 'Password changed. You stay signed in on this device.' });
    } catch (err) {
      setPwMsg({ type: 'error', text: apiErrorMessage(err) });
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-16">
      <h1 className="font-display font-bold text-3xl mb-1">Your profile</h1>
      <div className="flex items-center gap-2 mb-8">
        <span className="text-sm text-muted">{user.email}</span>
        <Badge tone="gold">{user.role}</Badge>
      </div>

      <form onSubmit={saveProfile} className="space-y-4 mb-10">
        <Input label="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input label="Phone" placeholder="07XX XXX XXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        {msg.text && <Alert tone={msg.type === 'success' ? 'success' : 'error'}>{msg.text}</Alert>}
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
      </form>

      <h2 className="font-display font-semibold text-xl mb-4">Change password</h2>
      <form onSubmit={changePassword} className="space-y-4">
        <Input label="Current password" type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
        <Input label="New password" type="password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
        {pwMsg.text && <Alert tone={pwMsg.type === 'success' ? 'success' : 'error'}>{pwMsg.text}</Alert>}
        <Button type="submit" disabled={pwBusy} variant="outline">{pwBusy ? 'Updating…' : 'Update password'}</Button>
      </form>
    </div>
  );
}
