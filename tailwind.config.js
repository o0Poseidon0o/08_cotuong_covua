/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Noto Serif"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Be Vietnam Pro"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        imperial: {
          gold: '#d9a441',
          bronze: '#9c6e32',
          crimson: '#b8252a',
          jade: '#2aa89b',
          obsidian: '#121318',
          parchment: '#f4ecd8',
        },
      },
    },
  },
  plugins: [],
};
