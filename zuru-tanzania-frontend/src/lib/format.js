export const tzs = (n) =>
  new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(Number(n)) + ' TZS';

export const dateShort = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
