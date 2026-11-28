/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: "#15382f",
          dark: "#102b26",
          mid: "#173b31",
          ink: "#18342e",
          soft: "#315b48",
        },
        gold: {
          DEFAULT: "#c6ad78",
          light: "#d6c18d",
          muted: "#b69d68",
          pale: "#e4d5ad",
        },
        cream: {
          DEFAULT: "#f7f8f4",
          card: "#f4f4ed",
          sage: "#eaf0e8",
          border: "#e7ebe4",
        },
      },
      fontFamily: {
        sans: ["DM Sans", "System"],
        serif: ["Playfair Display", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
