import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useWishlist } from '../context/WishlistContext.jsx';
import { useLanguage } from '../lib/i18n.jsx';
import { apiErrorMessage } from '../api/client.js';

function HeartIcon({ filled }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

export default function WishlistButton({ itemType, itemId, variant = 'button', className = '' }) {
  const { user } = useAuth();
  const { isSaved, toggle } = useWishlist();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!itemType || !itemId) return null;
  const saved = isSaved(itemType, itemId);
  const label = saved ? t('wishlist.saved', 'Saved') : t('wishlist.save', 'Save');
  const ariaLabel = saved ? t('wishlist.remove_aria', 'Remove from saved') : t('wishlist.save_aria', 'Save for later');

  const onClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setBusy(true);
    setError('');
    try {
      await toggle(itemType, itemId);
    } catch (err) {
      setError(apiErrorMessage(err, t('wishlist.error', 'Could not update saved items')));
    } finally {
      setBusy(false);
    }
  };

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-pressed={saved}
        aria-label={ariaLabel}
        title={error || ariaLabel}
        className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
          saved
            ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100'
            : 'border-white/60 bg-white/90 text-navy hover:border-navy/30 hover:bg-white'
        } ${className}`}
      >
        <HeartIcon filled={saved} />
      </button>
    );
  }

  return (
    <div className="inline-flex flex-col items-start">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-pressed={saved}
        aria-label={ariaLabel}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-btn border px-3.5 py-2 text-sm font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
          saved
            ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
            : 'border-line bg-white text-navy hover:border-navy/30 hover:bg-ivory'
        } ${className}`}
      >
        <HeartIcon filled={saved} />
        <span>{busy ? '…' : label}</span>
      </button>
      {error && <span role="alert" className="mt-1 text-xs text-red-600">{error}</span>}
    </div>
  );
}
