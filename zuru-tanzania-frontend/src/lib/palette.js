// Recovery of the real Tanzania colour palette used by the frontend (green /
// gold on a warm cream) plus the Wanderly accent colours. Keeping these in one
// place means the design tokens stay identical across `src/index.css` and the
// new Wanderly UI.
export const palette = {
  tea: '#F5F2EC',        // cream background
  ink: '#1A1A18',        // near-black
  muted: '#5A5A55',      // grey
  line: '#E0DCD3',       // hairline border
  gd: '#0A2218',         // deep green (Zuru brand)
  gp: '#1A5C38',         // Zuru green
  gm: '#2D7A4F',         // Zuru mid green
  gl: '#C9921A',         // gold
  gll: '#E8B84B',        // bright gold
  wp: '#FFFFFF',         // white (Wanderly surface)
  wmb: '#F7F8FA',        // Wanderly light panel
  gbg: '#0A2218',        // deep green Wanderly hero backdrop
  stripe: 'rgba(26,92,56,0.72)',  // navy/green striped nav
};
