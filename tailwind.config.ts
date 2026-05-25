import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: '#0a0a0b',
          subtle: '#111114',
          raised: '#16161a',
          hover: '#1c1c22',
        },
        border: {
          DEFAULT: '#26262d',
          strong: '#33333d',
        },
        text: {
          DEFAULT: '#f5f5f7',
          muted: '#9a9aa6',
          dim: '#6b6b78',
        },
        brand: {
          DEFAULT: '#7c5cff',
          hover: '#8e72ff',
          soft: '#1e1738',
        },
        success: '#3ddc97',
        danger: '#ff5c7a',
        warning: '#ffb547',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        xl: '14px',
        '2xl': '20px',
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 8px 24px -12px rgba(0,0,0,0.6)',
      },
    },
  },
  plugins: [],
};

export default config;
