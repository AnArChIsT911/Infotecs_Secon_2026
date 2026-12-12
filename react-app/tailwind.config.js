/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./admin/index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        brand: {
          deep: "#032a68",
          blue: "#075fd4",
          sky: "#23c6f4",
          ink: "#062a5e",
        },
      },
      fontFamily: {
        sans: ["Manrope", "Inter", "PT Root UI", "Segoe UI", "sans-serif"],
      },
      borderRadius: {
        control: "4px",
      },
    },
  },
  plugins: [],
};
