// Small shared primitives used across pages.
const inputBase =
  'w-full rounded-input border bg-white px-4 py-3 text-sm text-charcoal outline-none transition-all duration-200 placeholder:text-muted/60 hover:border-sand-dark focus:border-teal focus:ring-2 focus:ring-teal/20';
const inputTone = (error) =>
  error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-line';
const labelClass = 'mb-1.5 block text-label font-semibold uppercase tracking-[0.08em] text-muted';

export function Button({ as: Comp = 'button', children, variant = 'primary', size = 'md', className = '', ...props }) {
  const base = 'inline-flex items-center justify-center gap-2 font-semibold rounded-btn transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
  const variants = {
    primary: 'bg-navy text-white shadow-soft hover:bg-navy-dark hover:shadow-card active:translate-y-px',
    secondary: 'bg-teal text-white shadow-soft hover:bg-teal-dark hover:shadow-card active:translate-y-px',
    outline: 'border border-navy text-navy hover:bg-navy hover:text-white active:translate-y-px',
    ghost: 'text-navy hover:bg-navy/5',
    gold: 'bg-sand text-charcoal hover:bg-sand-dark active:translate-y-px',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  };
  const sizes = {
    sm: 'px-4 py-2 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3.5 text-base',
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
      {label && <span className={labelClass}>{label}</span>}
      <input
        className={`${inputBase} ${inputTone(error)} ${className}`}
        {...props}
      />
      {error && <span className="block text-xs text-red-600 mt-1">{error}</span>}
    </label>
  );
}

export function Select({ label, error, className = '', children, ...props }) {
  return (
    <label className="block">
      {label && <span className={labelClass}>{label}</span>}
      <select
        className={`${inputBase} ${inputTone(error)} ${className}`}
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
      {label && <span className={labelClass}>{label}</span>}
      <textarea
        className={`${inputBase} ${inputTone(error)} ${className}`}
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
      className={`rounded-card border border-line bg-white shadow-soft ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }) {
  const tones = {
    neutral: 'bg-ivory text-muted',
    success: 'bg-green-50 text-green-700',
    warn: 'bg-orange-50 text-orange-700',
    danger: 'bg-red-50 text-red-700',
    gold: 'bg-sand/40 text-charcoal',
    teal: 'bg-teal/10 text-teal-dark',
    navy: 'bg-navy/10 text-navy',
    accent: 'bg-indigo-50 text-indigo-700',
    info: 'bg-sky-50 text-sky-700',
  };
  return <span className={`text-[0.65rem] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${tones[tone] || tones.neutral}`}>{children}</span>;
}

export function Spinner({ className = '' }) {
  return (
    <div className={`animate-spin rounded-full border-2 border-line border-t-teal w-5 h-5 ${className}`} />
  );
}

export function Alert({ children, tone = 'error' }) {
  const tones = {
    error: 'bg-red-50 border-red-200 text-red-700',
    success: 'bg-green-50 border-green-200 text-green-700',
    info: 'bg-ivory border-line text-muted',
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
