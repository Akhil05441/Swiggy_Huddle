/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#121212',
        cream: '#F3ECE0',
        lime: '#C8F560',
        pink: '#FF6FB5',
        yellow: '#FFD447',
        purple: '#B9A6FF',
        blue: '#4D6BFF',
        swiggy: '#FC8019',
      },
      fontFamily: {
        display: ['"Arial Black"', 'Impact', 'Arial', 'sans-serif'],
        sans: ['Arial', 'Helvetica', 'sans-serif'],
      },
      boxShadow: {
        brutal: '4px 4px 0 #121212',
        'brutal-sm': '2px 2px 0 #121212',
        'brutal-lg': '6px 6px 0 #121212',
        'brutal-lime': '4px 4px 0 #C8F560',
      },
    },
  },
  plugins: [],
};
