import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api, { apiErrorMessage } from '../api/client';
import { Input, Button, Alert, Badge } from '../components/ui.jsx';
import ImageUploader from '../components/ImageUploader.jsx';

const initialsOf = (name) =>
  (name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

export default function Profile() {
  const { user, refreshMe, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [avatarMsg, setAvatarMsg] = useState({ type: '', text: '' });
  const [verifyMsg, setVerifyMsg] = useState({ type: '', text: '', devToken: '' });
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const payload = { name: form.name.trim() };
      // The backend rejects an empty phone string, so omit it when blank.
      if (form.phone.trim()) payload.phone = form.phone.trim();
      await api.patch('/auth/me', payload);
      await refreshMe();
      setMsg({ type: 'success', text: 'Profile updated.' });
    } catch (err) {
      setMsg({ type: 'error', text: apiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const onAvatarUploaded = async (urls) => {
    const url = urls[0];
    if (!url) return;
    setAvatarMsg({ type: '', text: '' });
    try {
      await api.patch('/auth/me', { avatarUrl: url });
      await refreshMe();
      setAvatarMsg({ type: 'success', text: 'Profile photo updated.' });
    } catch (err) {
      setAvatarMsg({ type: 'error', text: apiErrorMessage(err, 'Could not save your new photo') });
    }
  };

  const resendVerification = async () => {
    setVerifyBusy(true);
    setVerifyMsg({ type: '', text: '', devToken: '' });
    try {
      const { data } = await api.post('/auth/verify-email/send');
      setVerifyMsg({
        type: 'success',
        text: data?.message || 'Verification link sent.',
        devToken: data?.devToken || '',
      });
      if (data?.verified) await refreshMe();
    } catch (err) {
      setVerifyMsg({
        type: 'error',
        text: apiErrorMessage(err, 'Could not send the verification email'),
        devToken: '',
      });
    } finally {
      setVerifyBusy(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwBusy(true); setPwMsg({ type: '', text: '' });
    try {
      await api.post('/auth/change-password', pw);
      // The backend revoked every refresh token, so the user must sign in again.
      await logout();
      navigate('/login', {
        replace: true,
        state: { message: 'Password changed. Please sign in with your new password.' },
      });
    } catch (err) {
      setPwMsg({ type: 'error', text: apiErrorMessage(err) });
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-16">
      <h1 className="font-display font-bold text-3xl mb-3">Your profile</h1>
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <span className="text-sm text-muted">{user.email}</span>
        <Badge tone="gold">{user.role}</Badge>
        <Badge tone={user.emailVerified ? 'success' : 'warn'}>
          {user.emailVerified ? 'email verified' : 'email unverified'}
        </Badge>
      </div>

      {!user.emailVerified && (
        <div className="mb-6 space-y-2">
          <Button type="button" variant="outline" size="sm" onClick={resendVerification} disabled={verifyBusy}>
            {verifyBusy ? 'Sending…' : 'Resend verification email'}
          </Button>
          {verifyMsg.text && (
            <Alert tone={verifyMsg.type === 'success' ? 'success' : 'error'}>{verifyMsg.text}</Alert>
          )}
          {verifyMsg.devToken && (
            <p className="text-xs text-muted">
              Dev link:{' '}
              <Link
                to={`/verify-email?token=${encodeURIComponent(verifyMsg.devToken)}`}
                className="font-semibold text-gp hover:underline"
              >
                Verify email
              </Link>
            </p>
          )}
        </div>
      )}

      <div className="flex items-center gap-4 mb-8">
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.name}
            className="h-20 w-20 shrink-0 rounded-full border border-line object-cover"
          />
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-gp text-xl font-bold text-white">
            {initialsOf(user.name)}
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <ImageUploader
            kind="user"
            ownerId={user.id}
            title="Profile photo"
            buttonLabel={user.avatarUrl ? 'Change photo' : 'Upload photo'}
            onUploaded={onAvatarUploaded}
          />
          {avatarMsg.text && (
            <Alert tone={avatarMsg.type === 'success' ? 'success' : 'error'}>{avatarMsg.text}</Alert>
          )}
        </div>
      </div>

      <form onSubmit={saveProfile} className="space-y-4 mb-10">
        <Input label="Full name" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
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
