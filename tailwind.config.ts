import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-latin)", "var(--font-tc)", "'PingFang TC'", "'Microsoft JhengHei'", "sans-serif"],
      },
      colors: {
        ink: { DEFAULT: "#111110", soft: "#3d3c3a" },
        paper: "#fbfaf8",
        line: "#e9e6e1",
        accent: { DEFAULT: "#ff5a1f", dark: "#e0460d", soft: "#fff1ea" },
      },
      boxShadow: {
        card: "0 1px 2px rgba(17,17,16,.04), 0 4px 16px -4px rgba(17,17,16,.06)",
        lift: "0 2px 4px rgba(17,17,16,.04), 0 24px 48px -16px rgba(17,17,16,.16)",
      },
      maxWidth: { site: "72rem" },
    },
  },
  plugins: [],
} satisfies Config;
