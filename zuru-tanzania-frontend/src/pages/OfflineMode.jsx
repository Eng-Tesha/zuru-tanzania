import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { Button, Card } from '../components/ui.jsx';
import offlineImg from '../assets/offline.svg?url';

const offlineBanner = {
  src: offlineImg,
  alt: 'Offline access — app cached pages',
  label: 'Offline access',
  caption: 'The app caches what you have seen on this device, so you can still open these pages without a signal.',
};

export default function OfflineMode() {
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
          <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">Offline access</h1>
          <div className="relative rounded-2xl overflow-hidden bg-[#0f172a] shadow-sm">
            <img src={offlineBanner.src} alt={offlineBanner.alt} className="w-full h-[280px] object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-[#0f172a]/70 to-transparent" />
            <div className="absolute inset-0 px-6 md:px-14 pt-16 pb-8 text-white">
              <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">{offlineBanner.label}</h1>
              <p className="text-sm text-muted mb-8 max-w-2xl">{offlineBanner.caption}</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${online ? 'bg-green-50' : 'bg-red-50'}`}>
                  {online ? '🟢' : '🔴'}
                </div>
                <div>
                  <div className="font-display font-semibold text-xl">{online ? 'Online' : 'Offline'}</div>
                  <div className={`text-xs ${online ? 'text-green-700' : 'text-red-600'}`}>
                    {online ? 'Connection restored' : 'Working without a signal'}
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted mt-3">
                {online
                  ? 'Cached pages will continue to load. New visits will be stored for later.'
                  : 'The app is using the last synced cache. Refresh the page if your connection returns.'}
              </p>
            </Card>

            <Card>
              <h2 className="font-display font-semibold text-xl mb-3">Quick access</h2>
              {fetched ? (
                <div className="space-y-2">
                  {tours.length === 0 ? (
                    <p className="text-sm text-muted">No cached destinations yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {tours.map((t) => (
                        <div key={t.id} className="flex items-center justify-between border border-line rounded-xl px-4 py-3">
                          <div>
                            <div className="font-semibold text-sm">{t.title}</div>
                            <div className="text-xs text-muted">{t.destination?.name}</div>
                          </div>
                          <span className="text-sm text-gm font-semibold">{t.priceTzs} TZS</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted">Loading cached data…</p>
              )}
              <Button variant="outline" onClick={refresh} disabled={busy}>{busy ? 'Refreshing…' : 'Refresh cache'}</Button>
            </Card>
          </div>

          <div className="mt-8 text-center">
            <Button as={Link} to="/safety" variant="outline">
              🛡️ Safety hub
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
