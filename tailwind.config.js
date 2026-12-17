/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/renderer/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        sticky: '0 14px 32px -6px rgba(15, 23, 42, 0.24), 0 6px 14px -4px rgba(15, 23, 42, 0.14)',
        'sticky-hover': '0 20px 40px -8px rgba(15, 23, 42, 0.30), 0 8px 18px -4px rgba(15, 23, 42, 0.18)',
      },
    },
  },
  plugins: [],
};
