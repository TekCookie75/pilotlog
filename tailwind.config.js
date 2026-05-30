/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Aviation instrument-panel palette (Section 8.1)
      colors: {
        cockpit: {
          bg:      '#0F1923', // deep cockpit navy (background)
          surface: '#1C2B3A',
          border:  '#2A3F52',
          text:    '#E8EDF2', // text primary
          muted:   '#8A9BB0', // text muted
        },
        status: {
          green:    '#22C55E',
          greenBg:  '#052E16',
          amber:    '#F59E0B',
          amberBg:  '#2D1B00',
          red:      '#EF4444',
          redBg:    '#2D0707',
        },
        accent: {
          blue: '#3B82F6',
          sep:  '#60A5FA', // SEP colour (blue)
          ul:   '#34D399', // UL colour (green)
        },
      },
      fontFamily: {
        // Inter for labels/prose, JetBrains Mono for data values
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}
