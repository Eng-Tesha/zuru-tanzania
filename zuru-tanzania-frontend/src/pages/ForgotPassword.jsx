import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { Alert, Button, Input } from '../components/ui.jsx';

export default function ForgotPassword() {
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
        message: data?.message || 'If that account exists, a reset link is on its way.',
        devToken: data?.devToken || '',
      });
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not request a reset link'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-cream px-4 py-12">
      <div className="fade-up w-full max-w-sm space-y-4 rounded-2xl border border-line bg-white p-6 shadow-sm">
        <div>
          <h1 className="font-display text-lg font-bold">Forgot your password?</h1>
          <p className="mt-1 text-sm text-muted">
            Enter your account email and we will send you a reset link.
          </p>
        </div>

        {sent ? (
          <div className="space-y-3">
            <Alert tone="success">{sent.message}</Alert>
            {sent.devToken && (
              <Alert tone="info">
                Development mode:{' '}
                <Link
                  to={`/reset-password?token=${encodeURIComponent(sent.devToken)}`}
                  className="font-semibold text-gp underline"
                >
                  open the reset link
                </Link>
                .
              </Alert>
            )}
            <Link to="/login" className="block text-sm font-semibold text-gp hover:underline">
              ← Back to login
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <Input
              label="Email"
              type="email"
              required
              autoComplete="email"
              placeholder="m@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {error && <Alert>{error}</Alert>}
            <Button type="submit" disabled={busy} className="w-full justify-center">
              {busy ? 'Sending…' : 'Send reset link'}
            </Button>
            <Link to="/login" className="block text-center text-sm text-muted hover:underline">
              ← Back to login
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
