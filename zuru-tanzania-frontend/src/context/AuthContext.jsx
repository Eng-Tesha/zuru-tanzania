import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setSession, clearSession, setOnAuthChange, tryRefresh } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setOnAuthChange(setUser);
  }, []);

  // On first load, try to turn a stored refresh token into a live session.
  useEffect(() => {
    (async () => {
      const refreshToken = localStorage.getItem('zuru_refresh_token');
      if (!refreshToken) return setReady(true);
      try {
        await tryRefresh();
        const { data } = await api.get('/auth/me');
        setUser(data.user);
      } catch {
        clearSession();
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setSession(data);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    setSession(data);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('zuru_refresh_token');
    clearSession();
    setUser(null);
    if (refreshToken) {
      try { await api.post('/auth/logout', { refreshToken }); } catch { /* best effort */ }
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const { data } = await api.get('/auth/me');
    setUser(data.user);
    return data.user;
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    if (!credential) throw new Error('Google sign-in did not return a credential');
    const { data } = await api.post('/auth/google', { credential });
    setSession(data);
    setUser(data.user);
    return data.user;
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, login, register, loginWithGoogle, logout, refreshMe, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
