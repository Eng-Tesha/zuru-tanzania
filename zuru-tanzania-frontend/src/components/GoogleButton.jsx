import { useEffect, useRef } from 'react';

// Renders the Google Identity Services button. The client id normally comes
// from the backend /api/config (public and shared with POST /auth/google);
// VITE_GOOGLE_CLIENT_ID is only an optional build-time fallback. Returns null
// when no client id is configured so the button never renders half-broken.
export default function GoogleButton({ onCredential, text = 'signin_with', clientId }) {
  const box = useRef(null);
  const handler = useRef(onCredential);
  const resolvedClientId = clientId || import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  useEffect(() => {
    handler.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!resolvedClientId) return undefined;
    let timer;
    let tries = 0;
    const init = () => {
      if (!window.google?.accounts?.id || !box.current) return false;
      window.google.accounts.id.initialize({
        client_id: resolvedClientId,
        callback: (res) => handler.current?.(res.credential),
      });
      window.google.accounts.id.renderButton(box.current, {
        theme: 'outline', size: 'large', text, shape: 'rectangular', width: 336,
      });
      return true;
    };
    if (!init()) {
      timer = setInterval(() => {
        tries += 1;
        if (init() || tries >= 80) clearInterval(timer);
      }, 150);
    }
    return () => clearInterval(timer);
  }, [text, resolvedClientId]);

  if (!resolvedClientId) return null;
  return <div ref={box} className="flex justify-center" />;
}
