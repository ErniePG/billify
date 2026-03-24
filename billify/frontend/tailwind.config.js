/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Old Money Fields - Billify
        primary: {
          50: '#fffef5',
          100: '#fffbe6',
          200: '#fff6c0',
          300: '#ffee99',
          400: '#ffe74d',
          500: '#FFD100', // Amarillo principal
          600: '#e6bc00',
          700: '#cc9f00',
          800: '#997700',
          900: '#665000',
        },
        secondary: {
          50: '#f8f8f8',
          100: '#f0f0f0',
          200: '#e3e3e3',
          300: '#d6d6d6',
          400: '#b8b8b8',
          500: '#D6D6D6', // Gris claro
          600: '#999999',
          700: '#666666',
          800: '#333533', // Verde oscuro
          900: '#202020',
        },
        accent: {
          light: '#FFEE32', // Amarillo claro
          DEFAULT: '#FFD100', // Amarillo principal
          dark: '#333533', // Verde oscuro
        },
        dark: {
          DEFAULT: '#202020',
          light: '#333533',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}