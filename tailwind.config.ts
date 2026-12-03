import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "system-ui",
          "-apple-system",
          "'Noto Sans TC'",
          "'PingFang TC'",
          "'Microsoft JhengHei'",
          "sans-serif",
        ],
      },
      colors: {
        ink: "#16130f",
        paper: "#f7f4ee",
        accent: { DEFAULT: "#e2552b", dark: "#c2421c" },
      },
    },
  },
  plugins: [],
} satisfies Config;
