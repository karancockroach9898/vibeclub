/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        editorial: ['"Newsreader"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        line: 'var(--border-line)',
        ink: 'var(--text-ink)',
        muted: 'var(--text-muted)',
        subtle: 'var(--text-subtle)',
        active: 'var(--active)',
        success: 'var(--success)',
        warning: 'var(--warning)',
        danger: 'var(--danger)',
        'danger-hover': 'var(--danger-hover)',
        'danger-soft': 'var(--danger-soft)',
        accent: 'var(--accent)',
        'accent-ink': 'var(--accent-ink)',
        'accent-hover': 'var(--accent-hover)',
        'accent-soft': 'var(--accent-soft)',
        elevated: 'var(--bg-elevated)',
      },
      borderRadius: {
        card: 'var(--radius-card)',
        control: 'var(--radius-control)',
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
