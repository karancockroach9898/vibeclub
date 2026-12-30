/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        editorial: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: 'rgb(var(--canvas-rgb) / <alpha-value>)',
        surface: 'rgb(var(--surface-rgb) / <alpha-value>)',
        elevated: 'rgb(var(--elevated-rgb) / <alpha-value>)',
        line: 'rgb(var(--line-rgb) / <alpha-value>)',
        ink: 'rgb(var(--ink-rgb) / <alpha-value>)',
        muted: 'rgb(var(--muted-rgb) / <alpha-value>)',
        subtle: 'rgb(var(--subtle-rgb) / <alpha-value>)',
        active: 'rgb(var(--active-rgb) / <alpha-value>)',
        success: 'rgb(var(--success-rgb) / <alpha-value>)',
        warning: 'rgb(var(--warning-rgb) / <alpha-value>)',
        danger: 'rgb(var(--danger-rgb) / <alpha-value>)',
        'danger-hover': 'rgb(var(--danger-hover-rgb) / <alpha-value>)',
        'danger-strong': 'rgb(var(--danger-strong-rgb) / <alpha-value>)',
        'danger-strong-hover': 'rgb(var(--danger-strong-hover-rgb) / <alpha-value>)',
        'danger-soft': 'rgb(var(--danger-soft-rgb) / <alpha-value>)',
        accent: 'rgb(var(--accent-rgb) / <alpha-value>)',
        'accent-ink': 'rgb(var(--accent-ink-rgb) / <alpha-value>)',
        'accent-hover': 'rgb(var(--accent-hover-rgb) / <alpha-value>)',
        'accent-soft': 'rgb(var(--accent-soft-rgb) / <alpha-value>)',
        badge: '#FF3B30',
        hairline: '#ECEEF2',
        canvassoft: '#F2F3F7',
      },
      maxWidth: {
        app: '430px',
      },
      opacity: {
        12: '0.12',
      },
      borderRadius: {
        card: '18px',
        control: 'var(--radius-control)',
        squircle: '14px',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        popover: 'var(--shadow-popover)',
      },
      fontSize: {
        eyebrow: ['0.625rem', { lineHeight: '1.4', letterSpacing: '0.13em', fontWeight: '700' }],
        'display-sm': ['1.5rem', { lineHeight: '1.2', letterSpacing: '-0.03em' }],
        'display-md': ['2rem', { lineHeight: '1.12', letterSpacing: '-0.04em' }],
      },
      keyframes: {
        'ui-fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'ui-slide-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'ui-fade-in 180ms ease-out both',
        'slide-up': 'ui-slide-up 220ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
      zIndex: {
        header: '30',
        drawer: '60',
        modal: '80',
        toast: '100',
      },
    },
  },
  plugins: [],
};
