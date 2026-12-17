import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { Alert, PageLoader } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../lib/i18n.jsx';

export default function VerifyEmail() {
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { user, refreshMe } = useAuth();
  const [status, setStatus] = useState(token ? 'loading' : 'missing');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('missing');
      return undefined;
    }
    let alive = true;
    setStatus('loading');
    api
      .post('/auth/verify-email', { token })
      .then((r) => {
        if (!alive) return;
        setMessage(r.data?.message || t('verify.default_success'));
        setStatus('success');
        if (user) refreshMe().catch(() => {});
      })
      .catch((err) => {
        if (!alive) return;
        setMessage(apiErrorMessage(err, t('verify.error')));
        setStatus('error');
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-cream px-4 py-12">
      <div className="fade-up w-full max-w-sm space-y-4 rounded-2xl border border-line bg-white p-6 shadow-sm">
        <h1 className="font-display text-lg font-bold">{t('verify.title')}</h1>

        {status === 'loading' && <PageLoader />}
        {status === 'missing' && (
          <Alert tone="info">{t('verify.missing')}</Alert>
        )}
        {status === 'success' && <Alert tone="success">{message}</Alert>}
        {status === 'error' && <Alert>{message}</Alert>}

        <div className="flex flex-wrap gap-4 text-sm font-semibold text-gp">
          <Link to={user ? '/profile' : '/login'} className="hover:underline">
            {user ? t('verify.go_profile') : t('verify.go_login')}
          </Link>
          <Link to="/" className="hover:underline">{t('verify.home')}</Link>
        </div>
      </div>
    </div>
  );
}
