/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        maroon: {
          DEFAULT: '#840000',
          dark: '#4e0000',
        },
        green: {
          DEFAULT: '#003a00',
        },
        muted: '#5f5c5c',
        line: '#dbdbdb',
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans Variable', 'sans-serif'],
        display: ['Plus Jakarta Sans Variable', 'sans-serif'],
        body: ['Plus Jakarta Sans Variable', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 4px rgba(0,0,0,0.08), 0 4px 16px rgba(0,0,0,0.04)',
      },
    },
  },
  plugins: [],
};
