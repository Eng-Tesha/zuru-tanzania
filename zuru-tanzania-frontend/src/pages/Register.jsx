import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useConfig } from '../context/ConfigContext.jsx';
import { apiErrorMessage } from '../api/client';
import { Alert } from '../components/ui.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import { useLanguage } from '../lib/i18n.jsx';

const fieldClass =
  'w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-gp focus:ring-2 focus:ring-gp/15';

const labelClass = 'mb-1.5 block text-sm font-semibold text-ink';

export default function Register() {
  const { t } = useLanguage();
  const { register, loginWithGoogle } = useAuth();
  const { config } = useConfig();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const googleReady = Boolean(config?.google?.enabled && config?.google?.clientId);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = { name: form.name.trim(), email: form.email.trim(), password: form.password };
      // The backend validates phone on presence, so omit it when left blank.
      if (form.phone.trim()) payload.phone = form.phone.trim();
      await register(payload);
      navigate('/');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not create your account'));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async (credential) => {
    setError('');
    try {
      await loginWithGoogle(credential);
      navigate('/');
    } catch (err) {
      setError(apiErrorMessage(err, 'Google sign-up failed'));
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-cream px-4 py-12">
      <div className="fade-up w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <form onSubmit={submit}>
          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <div>
              <h1 className="font-display text-base font-bold">{t('auth.register_title')}</h1>
              <p className="mt-1 text-sm text-muted">
                {t('auth.register_subtitle')}
              </p>
            </div>
            <Link
              to="/login"
              className="shrink-0 pt-0.5 text-sm font-semibold text-ink hover:underline"
            >
              {t('auth.login_link')}
            </Link>
          </div>

          {/* Fields */}
          <div className="space-y-5 px-6 py-6">
            <div>
              <label htmlFor="name" className={labelClass}>
                {t('auth.full_name')}
              </label>
              <input
                id="name"
                type="text"
                required
                autoComplete="name"
                placeholder="John Doe"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor="email" className={labelClass}>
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
              <label htmlFor="phone" className={labelClass}>
                {t('auth.phone')}
              </label>
              <input
                id="phone"
                type="tel"
                autoComplete="tel"
                placeholder="07XX XXX XXX"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor="password" className={labelClass}>
                {t('auth.password')}
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className={fieldClass}
              />
              <p className="mt-1.5 text-xs text-muted">{t('auth.password_hint')}</p>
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
              {busy ? t('auth.creating') : t('auth.create_btn')}
            </button>
            {googleReady && (
              <GoogleButton
                onCredential={handleGoogle}
                text="signup_with"
                clientId={config.google.clientId}
              />
            )}
          </div>
        </form>
      </div>
    </div>
  );
}