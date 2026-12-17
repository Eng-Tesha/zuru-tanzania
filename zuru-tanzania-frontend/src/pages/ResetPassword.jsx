import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { Alert, Button, Input } from '../components/ui.jsx';
import { useLanguage } from '../lib/i18n.jsx';

export default function ResetPassword() {
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      setError(t('reset.mismatch'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token, password });
      navigate('/login', {
        replace: true,
        state: { message: t('reset.success') },
      });
    } catch (err) {
      setError(apiErrorMessage(err, t('reset.error')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-cream px-4 py-12">
      <div className="fade-up w-full max-w-sm space-y-4 rounded-2xl border border-line bg-white p-6 shadow-sm">
        <div>
          <h1 className="font-display text-lg font-bold">{t('reset.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('reset.subtitle')}</p>
        </div>

        {!token ? (
          <div className="space-y-3">
            <Alert>{t('reset.missing')}</Alert>
            <Link to="/forgot-password" className="block text-sm font-semibold text-gp hover:underline">
              {t('reset.new_link')}
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <Input
              label={t('reset.new_password')}
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Input
              label={t('reset.confirm')}
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            {error && <Alert>{error}</Alert>}
            <Button type="submit" disabled={busy} className="w-full justify-center">
              {busy ? t('reset.updating') : t('reset.submit')}
            </Button>
            <Link to="/login" className="block text-center text-sm text-muted hover:underline">
              ← {t('common.back_login')}
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
