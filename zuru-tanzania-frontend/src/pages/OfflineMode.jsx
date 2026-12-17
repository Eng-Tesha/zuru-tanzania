import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useLanguage } from '../lib/i18n.jsx';
import { Button, Card } from '../components/ui.jsx';
import offlineImg from '../assets/offline.svg?url';

export default function OfflineMode() {
  const { t } = useLanguage();
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [fetched, setFetched] = useState(false);
  const [tours, setTours] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api.get('/tours', { params: { limit: 6 } })
      .then((r) => { if (alive) setTours(r.data.data || []); })
      .catch(() => {})
      .finally(() => { if (alive) setFetched(true); });
    return () => { alive = false; };
  }, []);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const r = await api.get('/tours', { params: { limit: 6 } });
      setTours(r.data.data);
    } catch {
      // Offline fallback: keep the last cached list.
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const onChange = () => setOnline(navigator.onLine);
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);
    return () => {
      window.removeEventListener('online', onChange);
      window.removeEventListener('offline', onChange);
    };
  }, []);

  // Register the service worker immediately so future navigations are cached.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    if (window.__zuruSwRegistered) return;
    window.__zuruSwRegistered = true;
    const swUrl = new URL('../sw.js', import.meta.url);
    navigator.serviceWorker.register(swUrl.href).catch(() => {});
  }, []);

  return (
    <div>
      <section className="px-6 md:px-14 pt-14 pb-10">
        <div className="max-w-4xl mx-auto">
          <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">{t('offline.title')}</h1>
          <div className="relative rounded-2xl overflow-hidden bg-[#0f172a] shadow-sm">
            <img src={offlineImg} alt={t('offline.alt')} className="w-full h-[280px] object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-[#0f172a]/70 to-transparent" />
            <div className="absolute inset-0 px-6 md:px-14 pt-16 pb-8 text-white">
              <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">{t('offline.title')}</h1>
              <p className="text-sm text-muted mb-8 max-w-2xl">{t('offline.caption')}</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${online ? 'bg-green-50' : 'bg-red-50'}`}>
                  {online ? '🟢' : '🔴'}
                </div>
                <div>
                  <div className="font-display font-semibold text-xl">{online ? t('offline.online') : t('offline.offline')}</div>
                  <div className={`text-xs ${online ? 'text-green-700' : 'text-red-600'}`}>
                    {online ? t('offline.restored') : t('offline.no_signal')}
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted mt-3">
                {online ? t('offline.online_hint') : t('offline.offline_hint')}
              </p>
            </Card>

            <Card>
              <h2 className="font-display font-semibold text-xl mb-3">{t('offline.quick_access')}</h2>
              {fetched ? (
                <div className="space-y-2">
                  {tours.length === 0 ? (
                    <p className="text-sm text-muted">{t('offline.no_cached')}</p>
                  ) : (
                    <div className="space-y-2">
                      {tours.map((tour) => (
                        <div key={tour.id} className="flex items-center justify-between border border-line rounded-xl px-4 py-3">
                          <div>
                            <div className="font-semibold text-sm">{tour.title}</div>
                            <div className="text-xs text-muted">{tour.destination?.name}</div>
                          </div>
                          <span className="text-sm text-gm font-semibold">{tour.priceTzs} TZS</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted">{t('offline.loading')}</p>
              )}
              <Button variant="outline" onClick={refresh} disabled={busy}>{busy ? t('offline.refreshing') : t('offline.refresh')}</Button>
            </Card>
          </div>

          <div className="mt-8 text-center">
            <Button as={Link} to="/safety" variant="outline">
              {t('common.safety_hub')}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
