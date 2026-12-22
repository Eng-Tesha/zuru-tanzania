/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        ui: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Type scale: major headings, body copy and labels.
        'display-xl': ['3.5rem', { lineHeight: '1.08', letterSpacing: '-0.02em' }],
        display: ['2.75rem', { lineHeight: '1.12', letterSpacing: '-0.015em' }],
        h1: ['2.25rem', { lineHeight: '1.15', letterSpacing: '-0.01em' }],
        h2: ['1.75rem', { lineHeight: '1.2' }],
        h3: ['1.375rem', { lineHeight: '1.3' }],
        h4: ['1.125rem', { lineHeight: '1.4' }],
        'body-lg': ['1.0625rem', { lineHeight: '1.7' }],
        body: ['0.9375rem', { lineHeight: '1.65' }],
        label: ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.08em' }],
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
