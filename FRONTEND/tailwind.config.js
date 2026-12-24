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
        ink: '#1e1e1e',
        muted: '#5f5c5c',
        line: '#dbdbdb',
        wash: '#f3f3f3',
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans Variable', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
