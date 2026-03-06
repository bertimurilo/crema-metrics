import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        amber: {
          300: 'hsl(45, 80%, 80%)',
          400: 'hsl(45, 80%, 72%)',
          500: 'hsl(45, 80%, 65%)',
          600: 'hsl(45, 80%, 55%)',
        },
        fondo: {
          base: 'hsl(30, 8%, 9%)',
          card: 'hsl(30, 8%, 12%)',
          card2: 'hsl(30, 8%, 14%)',
          border: 'hsl(30, 8%, 18%)',
          input: 'hsl(30, 8%, 16%)',
          muted: 'hsl(30, 8%, 11%)',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
      },
    },
  },
  plugins: [],
}

export default config