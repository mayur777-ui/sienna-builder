/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Design System colors mapped from CSS variables
        bg: 'var(--ds-bg)',
        surface: 'var(--ds-surface)',
        border: 'var(--ds-border)',
        'border-soft': 'var(--ds-border-soft)',
        accent: 'var(--ds-accent)',
        'accent-55': 'var(--ds-accent-55)',
        'accent-33': 'var(--ds-accent-33)',
        'accent-22': 'var(--ds-accent-22)',
        text: {
          DEFAULT: 'var(--ds-text)',
          strong: 'var(--ds-text-strong)',
          muted: 'var(--ds-text-muted)',
          'muted-2': 'var(--ds-text-muted-2)',
          faint: 'var(--ds-text-faint)',
        },
        success: 'var(--ds-success)',
      },
      fontFamily: {
        display: ['var(--ds-font-display)', 'sans-serif'],
        body: ['var(--ds-font-body)', 'sans-serif'],
      },
      fontSize: {
        hero: 'var(--ds-fs-hero)',
        h2: 'var(--ds-fs-h2)',
        stat: 'var(--ds-fs-stat)',
        lead: 'var(--ds-fs-lead)',
        body: 'var(--ds-fs-body)',
        desc: 'var(--ds-fs-desc)',
        sm: 'var(--ds-fs-sm)',
        xs: 'var(--ds-fs-xs)',
        label: 'var(--ds-fs-label)',
      },
      fontWeight: {
        light: 'var(--ds-fw-light)',
        regular: 'var(--ds-fw-regular)',
        medium: 'var(--ds-fw-medium)',
        strong: 'var(--ds-fw-strong)',
        display: 'var(--ds-fw-display)',
      },
      letterSpacing: {
        label: 'var(--ds-ls-label)',
        caps: 'var(--ds-ls-caps)',
        tight: 'var(--ds-ls-tight)',
      },
      lineHeight: {
        hero: 'var(--ds-lh-hero)',
        head: 'var(--ds-lh-head)',
        lead: 'var(--ds-lh-lead)',
        body: 'var(--ds-lh-body)',
      },
      spacing: {
        1: 'var(--ds-space-1)',
        2: 'var(--ds-space-2)',
        3: 'var(--ds-space-3)',
        4: 'var(--ds-space-4)',
        6: 'var(--ds-space-6)',
        7: 'var(--ds-space-7)',
        8: 'var(--ds-space-8)',
        12: 'var(--ds-space-12)',
        20: 'var(--ds-space-20)',
        30: 'var(--ds-space-30)',
      },
      maxWidth: {
        content: 'var(--ds-max-content)',
      },
      backgroundImage: {
        'gradient-blue': 'radial-gradient(ellipse at center, var(--ds-accent-33) 0%, transparent 60%)',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-in-out',
        'slide-up': 'slideUp 0.2s ease-out',
        'reveal': 'reveal 1.6s cubic-bezier(0.65, 0, 0.15, 1)',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        reveal: {
          from: { clipPath: 'inset(0 100% 0 0)' },
          to: { clipPath: 'inset(0 0 0 0)' },
        },
      },
      transitionDuration: {
        hover: 'var(--ds-dur-hover)',
        reveal: 'var(--ds-dur-reveal)',
      },
      transitionTimingFunction: {
        reveal: 'var(--ds-ease-reveal)',
      },
    },
  },
  plugins: [],
};
