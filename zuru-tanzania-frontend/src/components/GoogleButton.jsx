import { useEffect, useRef } from 'react';

export default function GoogleButton({ onCredential, text = 'signin_with' }) {
  const box = useRef(null);
  const handler = useRef(onCredential);
  handler.current = onCredential;

  useEffect(() => {
    if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) return undefined;
    let timer;
    const init = () => {
      if (!window.google || !box.current) return false;
      window.google.accounts.id.initialize({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        callback: (res) => handler.current(res.credential),
      });
      window.google.accounts.id.renderButton(box.current, {
        theme: 'outline', size: 'large', text, shape: 'rectangular', width: 336,
      });
      return true;
    };
    if (!init()) {
      timer = setInterval(() => { if (init()) clearInterval(timer); }, 150);
    }
    return () => clearInterval(timer);
  }, [text]);

  if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) {
    return (
      <button type="button" disabled className="w-full cursor-not-allowed rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-muted opacity-70">
        Google sign-in unavailable
      </button>
    );
  }

  return <div ref={box} className="flex justify-center" />;
}