module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        slate: {
          950: '#0b1220'
        }
      },
      boxShadow: {
        soft: '0 12px 28px rgba(15, 23, 42, 0.08)'
      }
    },
  },
  plugins: [],
};
