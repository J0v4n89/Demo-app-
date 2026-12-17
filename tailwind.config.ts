import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#254E91",
          50: "#F5F7FA",
          100: "#EDF1F7",
          600: "#1F4076",
          700: "#1A355F",
        },
        ink: {
          DEFAULT: "#17243C",
          muted: "#526078",
        },
        line: "#DDE3EB",
        success: "#15803D",
        warning: "#B45309",
        danger: "#B91C1C",
      },
      fontFamily: {
        sans: [
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
