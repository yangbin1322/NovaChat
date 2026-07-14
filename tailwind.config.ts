import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // ChatGPT-style dark palette
        nova: {
          900: '#171717',
          800: '#212121',
          700: '#2f2f2f',
          600: '#40414f',
        },
      },
      borderRadius: {
        bubble: '18px',
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
    },
  },
  plugins: [],
};

export default config;
