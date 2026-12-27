// The colours are set for each theme in src/index.css.
const themed = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        page: themed('page'),
        card: themed('card'),
        ink: themed('ink'),
        muted: themed('muted'),
        line: themed('line'),
        wash: themed('wash'),
        fresh: themed('fresh'),
        maroon: themed('maroon'),
        accent: themed('accent'),
      },
      // Quick to start and slow to settle, like a spring without a bounce.
      transitionTimingFunction: { orbit: 'cubic-bezier(0.32, 0.72, 0, 1)' },
      borderRadius: { card: '20px' },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
