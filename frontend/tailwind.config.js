/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#162447',
          800: '#1f3366',
          700: '#27407f',
        },
      },
    },
  },
  plugins: [],
};
