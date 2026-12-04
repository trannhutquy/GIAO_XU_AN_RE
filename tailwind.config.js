/**
 * Tailwind cho PWA vanilla.
 *
 * - prefix "tw-": mọi utility có dạng tw-flex, tw-p-2.5... nên KHÔNG trùng
 *   với hàng ngàn class cũ trong index.html.
 * - preflight = false: không inject CSS reset toàn cục (sẽ làm gãy layout cũ).
 * - chỉ bật layer "utilities": không dùng base/components.
 * - rebuild: ./build-tailwind.ps1 (xem comment trong file đó).
 */
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [require("path").join(__dirname, "index.html")],
  prefix: "tw-",
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        xd: {
          red: "#d32f2f",
        },
      },
      fontFamily: {
        xd: ['"Be Vietnam Pro"', "sans-serif"],
      },
      borderRadius: {
        xd: "var(--xd-radius-sm)",
      },
    },
  },
  plugins: [],
};
