import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { Alert, Button, Input } from '../components/ui.jsx';
import { useLanguage } from '../lib/i18n.jsx';

export default function ForgotPassword() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSent(null);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: email.trim() });
      setSent({
        message: data?.message || t('forgot.default_message'),
        devToken: data?.devToken || '',
      });
    } catch (err) {
      setError(apiErrorMessage(err, t('forgot.error')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-cream px-4 py-12">
      <div className="fade-up w-full max-w-sm space-y-4 rounded-2xl border border-line bg-white p-6 shadow-sm">
        <div>
          <h1 className="font-display text-lg font-bold">{t('forgot.title')}</h1>
          <p className="mt-1 text-sm text-muted">
            {t('forgot.subtitle')}
          </p>
        </div>

        {sent ? (
          <div className="space-y-3">
            <Alert tone="success">{sent.message}</Alert>
            {sent.devToken && (
              <Alert tone="info">
                {t('forgot.dev_mode')}{' '}
                <Link
                  to={`/reset-password?token=${encodeURIComponent(sent.devToken)}`}
                  className="font-semibold text-gp underline"
                >
                  {t('forgot.open_link')}
                </Link>
                .
              </Alert>
            )}
            <Link to="/login" className="block text-sm font-semibold text-gp hover:underline">
              ← {t('common.back_login')}
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <Input
              label={t('auth.email')}
              type="email"
              required
              autoComplete="email"
              placeholder="m@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {error && <Alert>{error}</Alert>}
            <Button type="submit" disabled={busy} className="w-full justify-center">
              {busy ? t('forgot.sending') : t('forgot.submit')}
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
