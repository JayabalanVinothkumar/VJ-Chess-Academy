/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"SF Pro Display"', '"Helvetica Neue"', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
      },
      colors: {
        ink: '#070b18',
        best: '#3fbf5f',
        book: '#5aa9ff',
        inacc: '#f2c14e',
        mistake: '#ff9440',
        blunder: '#ff4d5e',
      },
    },
  },
  plugins: [],
};
