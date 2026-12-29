/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Plus Jakarta Sans for headings, Inter for all interface text.
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        ui: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Type scale: responsive headings via clamp(), fixed body copy and labels.
        'display-xl': ['clamp(2.6rem, 7.5vw, 4.5rem)', { lineHeight: '1.05', letterSpacing: '-0.025em' }],
        display: ['clamp(2.1rem, 4.5vw, 3.25rem)', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        h1: ['clamp(1.75rem, 3.2vw, 2.25rem)', { lineHeight: '1.18', letterSpacing: '-0.02em' }],
        h2: ['clamp(1.5rem, 2.4vw, 1.875rem)', { lineHeight: '1.25', letterSpacing: '-0.015em' }],
        h3: ['clamp(1.125rem, 1.6vw, 1.375rem)', { lineHeight: '1.35', letterSpacing: '-0.01em' }],
        h4: ['1.0625rem', { lineHeight: '1.45', letterSpacing: '-0.005em' }],
        'body-lg': ['1.0625rem', { lineHeight: '1.7' }],
        body: ['0.9375rem', { lineHeight: '1.65' }],
        label: ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.02em' }],
      },
      colors: {
        // Brand palette — Modern African Coastal Luxury.
        navy: { DEFAULT: '#123B63', dark: '#0C2A47', light: '#1D4E7D' },
        teal: { DEFAULT: '#327F7B', dark: '#276663', light: '#3F9691' },
        sand: { DEFAULT: '#E8C99A', light: '#F3E3C8', dark: '#C9A46E' },
        ivory: '#FAF8F3',
        charcoal: '#263238',

        // Legacy names kept as aliases so existing pages use the new palette.
        gd: '#0C2A47',
        gp: '#123B63',
        gm: '#1D4E7D',
        gl: '#327F7B',
        gll: '#E8C99A',
        gp2: '#F7EFE0',
        cream: '#FAF8F3',
        line: '#E4DDD0',
        ink: '#263238',
        muted: '#5B6B73',
        heading: '#123B63',
        surface: '#FAF8F3',
        brand: '#123B63',
        'brand-dark': '#0C2A47',
      },
      borderRadius: {
        card: '1rem',
        input: '0.75rem',
        btn: '9999px',
      },
      maxWidth: {
        page: '1280px',
      },
      spacing: {
        'section-sm': '2.5rem',
        section: '4.5rem',
        'section-lg': '6rem',
      },
      boxShadow: {
        soft: '0 2px 10px rgba(18, 59, 99, 0.06)',
        card: '0 6px 24px rgba(18, 59, 99, 0.08)',
        'card-hover': '0 14px 36px rgba(18, 59, 99, 0.14)',
        focus: '0 0 0 3px rgba(50, 127, 123, 0.25)',
      },
    },
  },
  plugins: [],
};
