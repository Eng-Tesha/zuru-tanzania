import { useRef, useState } from 'react';
import { uploads, apiErrorMessage } from '../api/client';
import { useConfig } from '../context/ConfigContext.jsx';
import { Button, Alert } from './ui.jsx';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILES = 5;

/**
 * Reusable image uploader backed by POST /api/uploads/:kind/:ownerId.
 * The auth header is attached automatically by the api client interceptor.
 */
export default function ImageUploader({
  kind,
  ownerId,
  multiple = false,
  title = 'Upload image',
  buttonLabel = 'Choose image',
  onUploaded,
  disabled = false,
}) {
  const { config } = useConfig();
  const maxMb = Number(config?.uploads?.maxMb) || 5;
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const choose = () => {
    setError('');
    inputRef.current?.click();
  };

  const handleChange = async (e) => {
    const selected = Array.from(e.target.files || []);
    // Reset the input so the same file can be chosen again after an error.
    e.target.value = '';
    if (!selected.length) return;
    setError('');

    if (selected.length > MAX_FILES) {
      setError(`You can upload up to ${MAX_FILES} images at a time.`);
      return;
    }

    const maxBytes = maxMb * 1024 * 1024;
    const tooBig = selected.find((file) => file.size > maxBytes);
    if (tooBig) {
      setError(`"${tooBig.name}" is larger than the ${maxMb} MB limit.`);
      return;
    }

    const badType = selected.find((file) => file.type && !ALLOWED_TYPES.has(file.type));
    if (badType) {
      setError(`"${badType.name}" is not a JPEG, PNG or WebP image.`);
      return;
    }

    setBusy(true);
    try {
      const { data } = await uploads.upload(kind, ownerId, multiple ? selected : selected[0]);
      const rows = data?.data || [];
      const urls = rows.map((row) => row.url).filter(Boolean);
      if (onUploaded) onUploaded(urls, rows);
    } catch (err) {
      setError(apiErrorMessage(err, 'Upload failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {title && (
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
          {title}
        </span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="hidden"
        onChange={handleChange}
        disabled={busy || disabled || !ownerId}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy || disabled || !ownerId}
        onClick={choose}
      >
        {busy ? 'Uploading…' : buttonLabel}
      </Button>
      <p className="mt-1 text-xs text-muted">
        JPEG, PNG or WebP · up to {maxMb} MB{multiple ? ` each · max ${MAX_FILES} files` : ''}.
      </p>
      {error && <div className="mt-2"><Alert>{error}</Alert></div>}
    </div>
  );
}
