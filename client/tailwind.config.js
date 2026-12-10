/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#050816',
          900: '#0B1023',
          800: '#111834',
          700: '#182246',
        },
      },
      boxShadow: {
        glow: '0 0 40px -10px rgba(124, 58, 237, 0.35)',
        'glow-cyan': '0 0 32px -10px rgba(6, 182, 212, 0.35)',
      },
    },
  },
  plugins: [],
};
