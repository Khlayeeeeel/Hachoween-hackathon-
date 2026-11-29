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
        mirage: {
          bg: "#080b10",
          ink: "#05070a",
          surface: "#101620",
          elevated: "#161e2a",
          border: "#293545",
          borderStrong: "#3c4d60",
          ivory: "#f3f0e9",
          muted: "#a8b3c2",
          subtle: "#718094",
          accent: "#65bdb1",
          accentStrong: "#216d67",
          warning: "#e4b25c",
          critical: "#e66d68",
          valid: "#58b88a",
        },
      },
      boxShadow: {
        "mirage-window": "0 22px 55px rgba(0, 0, 0, 0.34)",
        "mirage-float": "0 16px 38px rgba(0, 0, 0, 0.3)",
      },
      transitionTimingFunction: {
        "mirage-out": "cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
