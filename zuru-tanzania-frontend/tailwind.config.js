/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Montserrat', 'system-ui', 'sans-serif'],
        ui: ['Montserrat', 'system-ui', 'sans-serif'],
      },
      colors: {
        gd: '#0A2218',
        gp: '#1A5C38',
        gm: '#2D7A4F',
        gl: '#C9921A',
        gll: '#E8B84B',
        gp2: '#FDF3DC',
        cream: '#F5F2EC',
        line: '#E0DCD3',

        // Body text is now dark green
        ink: '#0F3B26',
        muted: '#3F6B54',

        // Headings and titles keep the original near-black
        heading: '#1A1A18',

        // Used by Navbar.jsx but were missing from the config (adjust to taste)
        surface: '#F5F2EC',
        brand: '#1A5C38',
        'brand-dark': '#144A2D',
      },
      maxWidth: {
        page: '1280px',
      },
      boxShadow: {
        'card-hover': '0 12px 32px rgba(10, 34, 24, 0.14)',
      },
    },
  },
  plugins: [],
};