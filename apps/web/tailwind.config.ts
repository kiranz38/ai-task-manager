import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        forge: {
          bg: '#0B1220',
          panel: '#111827',
          'panel-alt': '#0F172A',
          border: '#1F2937',
          'border-light': '#374151',
          primary: '#2563EB',
          'primary-hover': '#1D4ED8',
          success: '#16A34A',
          warning: '#F59E0B',
          error: '#DC2626',
          text: '#E5E7EB',
          'text-muted': '#9CA3AF',
          'text-dim': '#6B7280',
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
