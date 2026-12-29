import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        display: ['var(--font-space-grotesk)', 'system-ui', 'sans-serif'],
      },
      colors: {
        onion: {
          50: '#FFF7ED',
          100: '#FFEDD5',
          200: '#FED7AA',
          300: '#FFA94D',
          400: '#FB923C',
          500: '#FF6B00',
          600: '#EA580C',
          700: '#C2410C',
          800: '#9A3412',
          900: '#7C2D12',
        },
        surface: {
          950: '#0B0D12',
          900: '#131720',
          800: '#1A202C',
          700: '#242C3D',
        },
      },
      boxShadow: {
        'orange-glow': '0 0 24px -4px rgba(255, 107, 0, 0.45)',
        'orange-glow-lg': '0 0 40px -6px rgba(255, 107, 0, 0.6)',
        'amber-glow': '0 0 18px -4px rgba(255, 169, 77, 0.4)',
      },
      backgroundImage: {
        'orange-gradient': 'linear-gradient(135deg, #FF6B00 0%, #FF8C00 100%)',
        'amber-gradient': 'linear-gradient(135deg, #FF8C00 0%, #FFA94D 100%)',
        'hero-radial': 'radial-gradient(circle at 50% 0%, rgba(255, 107, 0, 0.18) 0%, rgba(11, 13, 18, 0) 65%)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        shimmer: 'shimmer 2.2s linear infinite',
        float: 'float 4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
