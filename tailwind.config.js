/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#fdf8f0',
          100: '#faefd9',
          200: '#f4dab0',
          300: '#ecc07e',
          400: '#e3a04a',
          500: '#d4822a',
          600: '#b8691f',
          700: '#95521b',
          800: '#78421d',
          900: '#63381b',
          950: '#341b0b',
        },
        olive: {
          100: '#f2ead9',
          700: '#7d6530',
          800: '#6e5924',
          900: '#5c4a1e',
        },
        cream: {
          DEFAULT: '#f5f0e8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Playfair Display', 'Georgia', 'serif'],
      },
      boxShadow: {
        'card': '0 2px 12px rgba(0,0,0,0.08)',
        'card-hover': '0 8px 24px rgba(0,0,0,0.14)',
      }
    },
  },
  plugins: [],
}
