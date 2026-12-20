/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#FFF7ED',
          100: '#FFEDD5',
          200: '#FED7AA',
          300: '#FDBA74',
          400: '#FB923C',
          500: '#FC8019',
          600: '#EA6A0A',
          700: '#C2540A',
          800: '#9A430F',
          900: '#7C3810',
        },
        ink: {
          50: '#F7F6F5',
          100: '#EFEDEB',
          200: '#E2DFDC',
          300: '#C9C4BF',
          400: '#A39C95',
          500: '#7B746D',
          600: '#5C5650',
          700: '#3F3A36',
          800: '#2A2522',
          900: '#1C1917',
          950: '#12100E',
        },
        cream: '#FBF8F4',
        leaf: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          500: '#0E9F6E',
          600: '#0B855C',
          700: '#096B4B',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        display: ['"Fraunces Variable"', 'Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(28,25,23,0.04), 0 8px 24px -8px rgba(28,25,23,0.08)',
        'card-hover': '0 2px 4px rgba(28,25,23,0.04), 0 18px 40px -12px rgba(28,25,23,0.16)',
        glow: '0 14px 36px -10px rgba(252,128,25,0.55)',
        soft: '0 1px 2px rgba(28,25,23,0.04), 0 2px 8px rgba(28,25,23,0.04)',
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slide-in-right': {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        'slide-in-left': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.96) translateY(8px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'pop': {
          '0%': { transform: 'scale(0.8)', opacity: '0' },
          '70%': { transform: 'scale(1.05)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.55s cubic-bezier(0.22,1,0.36,1) both',
        'fade-in': 'fade-in 0.35s ease-out both',
        'slide-in-right': 'slide-in-right 0.3s cubic-bezier(0.22,1,0.36,1) both',
        'slide-in-left': 'slide-in-left 0.3s cubic-bezier(0.22,1,0.36,1) both',
        'scale-in': 'scale-in 0.25s cubic-bezier(0.22,1,0.36,1) both',
        float: 'float 5s ease-in-out infinite',
        pop: 'pop 0.35s cubic-bezier(0.22,1,0.36,1) both',
      },
    },
  },
  plugins: [],
}
