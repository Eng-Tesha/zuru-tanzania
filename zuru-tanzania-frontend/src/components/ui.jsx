// Small shared primitives used across pages.
export function Button({ as: Comp = 'button', children, variant = 'primary', size = 'md', className = '', ...props }) {
  const base = 'inline-flex items-center justify-center gap-2 font-semibold rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
  const variants = {
    primary: 'bg-gp text-white hover:bg-gm',
    gold: 'bg-gl text-gd hover:bg-gll',
    outline: 'border border-gp text-gp hover:bg-gp hover:text-white',
    ghost: 'text-gp hover:underline',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
  };
  return (
    <Comp className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`} {...props}>
      {children}
    </Comp>
  );
}

export function Input({ label, error, className = '', ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">{label}</span>}
      <input
        className={`w-full border rounded-xl px-3.5 py-2.5 text-sm bg-white outline-none transition-colors ${error ? 'border-red-400' : 'border-line focus:border-gp'} ${className}`}
        {...props}
      />
      {error && <span className="block text-xs text-red-600 mt-1">{error}</span>}
    </label>
  );
}

export function Select({ label, error, className = '', children, ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">{label}</span>}
      <select
        className={`w-full border rounded-xl px-3.5 py-2.5 text-sm bg-white outline-none transition-colors ${error ? 'border-red-400' : 'border-line focus:border-gp'} ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <span className="block text-xs text-red-600 mt-1">{error}</span>}
    </label>
  );
}

export function Textarea({ label, error, className = '', rows = 3, ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-xs font-semibold text-muted uppercase tracking-wide mb-1.5">{label}</span>}
      <textarea
        className={`w-full border rounded-xl px-3.5 py-2.5 text-sm bg-white outline-none transition-colors ${error ? 'border-red-400' : 'border-line focus:border-gp'} ${className}`}
        rows={rows}
        {...props}
      />
      {error && <span className="block text-xs text-red-600 mt-1">{error}</span>}
    </label>
  );
}

export function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`rounded-2xl border border-line bg-white shadow-sm ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }) {
  const tones = {
    neutral: 'bg-cream text-muted',
    success: 'bg-green-50 text-green-700',
    warn: 'bg-orange-50 text-orange-700',
    danger: 'bg-red-50 text-red-700',
    gold: 'bg-gll/20 text-gl',
    accent: 'bg-indigo-50 text-indigo-700',
    info: 'bg-sky-50 text-sky-700',
  };
  return <span className={`text-[0.65rem] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${tones[tone] || tones.neutral}`}>{children}</span>;
}

export function Spinner({ className = '' }) {
  return (
    <div className={`animate-spin rounded-full border-2 border-line border-t-gp w-5 h-5 ${className}`} />
  );
}

export function Alert({ children, tone = 'error' }) {
  const tones = {
    error: 'bg-red-50 border-red-200 text-red-700',
    success: 'bg-green-50 border-green-200 text-green-700',
    info: 'bg-cream border-line text-muted',
  };
  return <div className={`border rounded-xl px-4 py-3 text-sm ${tones[tone]}`}>{children}</div>;
}

export function EmptyState({ title, hint }) {
  return (
    <div className="text-center py-16 text-muted">
      <p className="font-display text-lg font-semibold text-heading mb-1">{title}</p>
      {hint && <p className="text-sm">{hint}</p>}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="flex items-center justify-center py-24">
      <Spinner />
    </div>
  );
}
