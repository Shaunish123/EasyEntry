/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Iris Garden Palette
        iris: {
          purple: '#A47DAB',    // Other elements - accents, highlights
          deep: '#692475',      // Background - main background color
          sage: '#82AB7D',      // Cards - card backgrounds
          moss: '#6A6B4E',      // Other elements - secondary accents
          text: '#000000',      // Text - primary text color
        },
        // Amethyst Dawn Haze (kept for backwards compatibility)
        amethyst: {
          deep: '#341C67',      
          lavender: '#C4AEF4',  
          plum: '#472F5B',      
          rose: '#CCA4B4',      
          gold: '#DCCE40',      
        },
      },
      fontFamily: {
        sans: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}