import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useConfig } from '../context/ConfigContext.jsx';
import { apiErrorMessage } from '../api/client';
import { Alert } from '../components/ui.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const fieldClass =
  'w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-gp focus:ring-2 focus:ring-gp/15';

export default function Login() {
  const { t } = useLanguage();
  const { login, loginWithGoogle } = useAuth();
  const { config } = useConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const notice = location.state?.message;
  const googleReady = Boolean(config?.google?.enabled && config?.google?.clientId);

  const goBack = () => navigate(
    location.state?.from?.pathname || '/',
    { state: location.state?.from?.state || null }
  );

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email, form.password);
      goBack();
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not sign in'));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async (credential) => {
    setError('');
    try {
      await loginWithGoogle(credential);
      goBack();
    } catch (err) {
      setError(apiErrorMessage(err, 'Google sign-in failed'));
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-cream px-4 py-12">
      <div className="fade-up w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <form onSubmit={submit}>
          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <div>
              <h1 className="font-display text-base font-bold">{t('auth.login_title')}</h1>
              <p className="mt-1 text-sm text-muted">
                {t('auth.login_subtitle')}
              </p>
            </div>
            <Link
              to="/register"
              className="shrink-0 pt-0.5 text-sm font-semibold text-ink hover:underline"
            >
              {t('auth.sign_up')}
            </Link>
          </div>

          {/* Fields */}
          <div className="space-y-5 px-6 py-6">
            {notice && <Alert tone="success">{notice}</Alert>}
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-ink">
                {t('auth.email')}
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="m@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={fieldClass}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-semibold text-ink">
                  {t('auth.password')}
                </label>
                <Link to="/forgot-password" className="text-sm text-ink hover:underline">
                  {t('auth.forgot')}
                </Link>
              </div>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className={fieldClass}
              />
            </div>

            {error && <Alert>{error}</Alert>}
          </div>

          {/* Actions */}
          <div className="space-y-2.5 border-t border-line bg-cream/60 px-6 py-6">
            <button
              type="submit"
              disabled={busy}
              className="w-full cursor-pointer rounded-lg bg-gp px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gm disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? t('auth.signing_in') : t('auth.login_btn')}
            </button>
            {googleReady && (
              <GoogleButton
                onCredential={handleGoogle}
                text="signin_with"
                clientId={config.google.clientId}
              />
            )}
          </div>
        </form>
      </div>
    </div>
  );
}