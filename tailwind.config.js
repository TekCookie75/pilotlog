/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Aviation instrument-panel palette (Section 8.1) + Glass-Cockpit EFB extensions.
      // Source of truth for raw-CSS usage lives as CSS variables in src/index.css;
      // these literal tokens mirror them so Tailwind opacity modifiers keep working.
      colors: {
        cockpit: {
          bg:      '#0F1923', // deep cockpit navy (background / field)
          surface: '#1C2B3A', // panel
          border:  '#2A3F52', // bezel
          text:    '#E8EDF2', // text primary
          muted:   '#8A9BB0', // text muted
        },
        // Layered navy elevation ramp — lets importance be expressed (field→panel→raised).
        panel: {
          field:   '#0F1923',
          DEFAULT: '#1C2B3A',
          raised:  '#233649',
        },
        bezel: {
          DEFAULT: '#2A3F52',
          light:   '#3A5169', // top-edge highlight (milled-bezel look)
        },
        status: {
          green:    '#22C55E',
          greenBg:  '#052E16',
          amber:    '#F59E0B', // CAUTION status (distinct role from the brand accent below)
          amberBg:  '#2D1B00',
          red:      '#EF4444',
          redBg:    '#2D0707',
        },
        accent: {
          blue: '#3B82F6', // demoted: informational / SEP only — no longer the primary action
          sep:  '#60A5FA', // SEP colour (blue)
          ul:   '#34D399', // UL colour (green)
          // Signature avionics amber — primary interactive accent (nav, focus, actions, key readouts).
          amber:     '#FFB000',
          amberSoft: '#C8860B',
        },
      },
      fontFamily: {
        // Hanken Grotesk for body/UI, Chakra Petch for display/instrument labels,
        // JetBrains Mono for all numeric/data values.
        sans:    ['"Hanken Grotesk"', 'system-ui', 'sans-serif'],
        display: ['"Chakra Petch"', 'system-ui', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        // Milled-bezel panel depth: faint inset top highlight + soft cast shadow.
        panel:        'inset 0 1px 0 0 rgba(255,255,255,0.04), 0 10px 28px -16px rgba(0,0,0,0.85)',
        'panel-raised':'inset 0 1px 0 0 rgba(255,255,255,0.06), 0 16px 34px -14px rgba(0,0,0,0.9)',
        // Annunciator-lamp blooms (color-matched glow).
        'lamp-amber': '0 0 12px -1px rgba(255,176,0,0.55), 0 0 0 1px rgba(255,176,0,0.30)',
        'lamp-green': '0 0 12px -1px rgba(34,197,94,0.55), 0 0 0 1px rgba(34,197,94,0.30)',
        'lamp-red':   '0 0 12px -1px rgba(239,68,68,0.55), 0 0 0 1px rgba(239,68,68,0.30)',
      },
    },
  },
  plugins: [],
}
