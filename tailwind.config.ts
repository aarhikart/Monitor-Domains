import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#F4F1FF",
          100: "#EAE3FF",
          200: "#D8CBFF",
          300: "#BBA3FF",
          400: "#9973FF",
          500: "#7546F6",
          600: "#6332EB",
          700: "#5122D0",
          800: "#421BA8",
          900: "#2E1278",
          950: "#1B0C47",
        },
        surface: {
          bg: "#F6F5FB",
          card: "#FFFFFF",
          input: "#F3F2F8",
          border: "#EAE8F2",
        },
      },
      fontFamily: {
        sans: [
          "Plus Jakarta Sans",
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 6px 24px -4px rgba(46, 18, 120, 0.06)",
        soft: "0 2px 12px rgba(46, 18, 120, 0.05)",
        fab: "0 8px 20px -2px rgba(99, 50, 235, 0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
