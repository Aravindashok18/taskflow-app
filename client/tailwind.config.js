/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#d9e6ff',
          200: '#b3ccff',
          300: '#80a8ff',
          400: '#4d7fff',
          500: '#265aff',
          600: '#1a3fe0',
          700: '#152fb0',
          800: '#12277f',
          900: '#0f1f5c'
        }
      }
    }
  },
  plugins: []
};
