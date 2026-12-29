import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { wishlists as wishlistsApi } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const WishlistContext = createContext({
  items: [],
  loading: false,
  isSaved: () => false,
  toggle: async () => {},
  remove: async () => {},
  refresh: async () => {},
});

const itemKey = (itemType, itemId) => `${itemType}:${itemId}`;

export function WishlistProvider({ children }) {
  const { user, ready } = useAuth();
  const userId = user?.id || null;
  const [state, setState] = useState({ userId: null, items: [], loading: false });

  const refresh = useCallback(async () => {
    if (!userId) {
      setState({ userId: null, items: [], loading: false });
      return [];
    }
    setState((prev) => ({ ...prev, userId, loading: true }));
    try {
      const { data } = await wishlistsApi.list();
      const next = data?.data || [];
      setState({ userId, items: next, loading: false });
      return next;
    } catch {
      setState({ userId, items: [], loading: false });
      return [];
    }
  }, [userId]);

  useEffect(() => {
    if (!ready || !userId) return undefined;
    let alive = true;
    wishlistsApi.list()
      .then(({ data }) => {
        if (alive) setState({ userId, items: data?.data || [], loading: false });
      })
      .catch(() => {
        if (alive) setState({ userId, items: [], loading: false });
      });
    return () => { alive = false; };
  }, [ready, userId]);

  const items = useMemo(
    () => (userId && state.userId === userId ? state.items : []),
    [userId, state]
  );
  const loading = Boolean(ready && userId && state.userId !== userId) || (userId ? state.loading : false);

  const savedKeys = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      map.set(itemKey(item.itemType, item.itemId), item);
    }
    return map;
  }, [items]);

  const isSaved = useCallback(
    (itemType, itemId) => Boolean(itemType && itemId && savedKeys.has(itemKey(itemType, itemId))),
    [savedKeys]
  );

  const toggle = useCallback(
    async (itemType, itemId) => {
      if (!userId) throw new Error('AUTH_REQUIRED');
      const existing = savedKeys.get(itemKey(itemType, itemId));
      if (existing) {
        await wishlistsApi.removeItem(itemType, itemId);
        setState((prev) => ({
          userId,
          loading: false,
          items: (prev.userId === userId ? prev.items : []).filter(
            (item) => itemKey(item.itemType, item.itemId) !== itemKey(itemType, itemId)
          ),
        }));
        return false;
      }
      const { data } = await wishlistsApi.add({ itemType, itemId });
      const created = data?.data;
      if (created) {
        setState((prev) => {
          const current = prev.userId === userId ? prev.items : [];
          const filtered = current.filter(
            (item) => itemKey(item.itemType, item.itemId) !== itemKey(itemType, itemId)
          );
          return { userId, loading: false, items: [created, ...filtered] };
        });
      }
      return true;
    },
    [userId, savedKeys]
  );

  const remove = useCallback(
    async (id) => {
      await wishlistsApi.remove(id);
      setState((prev) => ({
        userId,
        loading: false,
        items: (prev.userId === userId ? prev.items : []).filter((item) => item.id !== id),
      }));
    },
    [userId]
  );

  const value = useMemo(
    () => ({ items, loading, isSaved, toggle, remove, refresh }),
    [items, loading, isSaved, toggle, remove, refresh]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useWishlist() {
  return useContext(WishlistContext);
}
