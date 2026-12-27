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
        maroon: themed('maroon'),
        brand: '#840000', // UP maroon, the same in both themes. Only for the photo banner.
      },
      borderRadius: { card: '20px' },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
