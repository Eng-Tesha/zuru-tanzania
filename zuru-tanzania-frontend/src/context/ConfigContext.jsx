import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

// Public runtime flags served by the backend GET /api/config. Using this
// instead of build-time VITE_* flags keeps the frontend aligned with whatever
// the backend is actually configured to do (mock payments, AI, Google, uploads).
const ConfigContext = createContext({ config: null, loading: true });

export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api
      .get('/config')
      .then((r) => {
        if (alive) setConfig(r.data?.data || null);
      })
      .catch(() => {
        if (alive) setConfig(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <ConfigContext.Provider value={{ config, loading }}>
      {children}
    </ConfigContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export function useConfig() {
  return useContext(ConfigContext);
}
