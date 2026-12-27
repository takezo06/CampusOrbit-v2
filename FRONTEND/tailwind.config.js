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
        fill: themed('fill'),
        fresh: themed('fresh'),
        // Old names, kept until every screen is redesigned: maroon-dark and green.
        maroon: { DEFAULT: themed('maroon'), dark: '#4e0000' },
        green: { DEFAULT: '#003a00' },
      },
      borderRadius: { card: '20px' },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
