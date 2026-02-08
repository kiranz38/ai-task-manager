import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        forge: {
          bg: '#FFFFFF',
          'bg-subtle': '#F9FAFB',
          panel: '#FFFFFF',
          'panel-alt': '#F3F4F6',
          border: '#E5E7EB',
          'border-light': '#D1D5DB',
          primary: '#2563EB',
          'primary-hover': '#1D4ED8',
          success: '#16A34A',
          warning: '#D97706',
          error: '#DC2626',
          text: '#111827',
          'text-muted': '#6B7280',
          'text-dim': '#9CA3AF',
          header: '#09090B',
          'header-text': '#FAFAFA',
          'header-muted': '#A1A1AA',
          'header-border': '#27272A',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
export default config;
