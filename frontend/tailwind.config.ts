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
          bg: "#0b0f17",
          surface: "#121824",
          border: "#222b3d",
          ivory: "#f4f1ea",
          muted: "#9aa5b5",
          accent: "#4b83f2",
          warning: "#d99b26",
          critical: "#d64545",
          valid: "#2f9e66",
        },
      },
    },
  },
  plugins: [],
};

export default config;
