/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#f7f3ed',
        beige: '#f0e8df',
        line: '#cfc2b7',
        rose: '#a84f58',
        brown: '#322925',
        muted: '#6b605a',
        // Xám trung tính quanh ảnh, để không làm sai cảm nhận màu son
        stage: '#e9e9e8'
      },
      fontFamily: { display: ["'Playfair Display'", 'serif'] }
    }
  },
  plugins: []
};
