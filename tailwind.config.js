/** @type {import('tailwindcss').Config} */
module.exports = {
  future: {
    hoverOnlyWhenSupported: true,
  },
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        resolve: {
          teal: '#10B981',
          tealHover: '#059669',
          tealSoft: 'rgba(16, 185, 129, 0.14)',
          tealBorder: 'rgba(16, 185, 129, 0.35)',
          gold: '#F59E0B',
          goldSoft: 'rgba(245, 158, 11, 0.15)',
          danger: '#F43F5E',
          dangerSoft: 'rgba(244, 63, 94, 0.15)',
          cyan: '#06B6D4',
          canvas: '#0A0E13',
          surface: '#121820',
          raised: '#1D2733',
          elevated: '#253140',
        },
      },
    },
  },
  plugins: [],
};

