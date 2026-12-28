import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/hooks/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        surface: "#FFFFFF",
        mutedSurface: "#F1F5F9",
        hairline: "#E2E8F0",
        inkPrimary: "#0F172A",
        inkSecondary: "#475569",
        brand: {
          DEFAULT: "#005A9C",
          hover: "#004477",
          navy: "#17457A",
          gold: "#FFD84D",
        },
        credit: {
          bg: "#FEF3C7",
          fg: "#78350F",
          ink: "#B45309",
        },
        escrow: {
          bg: "#CCFBF1",
          fg: "#0F766E",
        },
        edu: {
          bg: "#F0F9FF",
          fg: "#0369A1",
        },
        danger: {
          DEFAULT: "#DC2626",
          hover: "#B91C1C",
          bg: "#FEE2E2",
          fg: "#B91C1C",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
