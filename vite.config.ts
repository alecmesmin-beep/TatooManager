import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  define: {
    __FONT_LICENSES__: JSON.stringify(
      ["@fontsource-variable/dm-sans", "@fontsource/dm-serif-display"]
        .map((pkg) => readFileSync("node_modules/" + pkg + "/LICENSE", "utf8"))
        .join("\n"),
    ),
  },
  base: "/TatooManager/",
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      injectRegister: false,
      manifest: {
        name: "TatooManager",
        short_name: "TatooManager",
        lang: "fr",
        display: "standalone",
        start_url: "./",
        scope: "./",
        theme_color: "#080808",
        background_color: "#080808",
        icons: [192, 512].map((size) => ({
          src: "icon-" + size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
        })),
      },
      workbox: {
        // L’ancien écran 0.3.0 ne peut pas envoyer de message au worker.
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ["**/*.{html,js,css,png,svg,webp,woff2,webmanifest}"],
        navigateFallback: "index.html",
        navigateFallbackAllowlist: [/^\/TatooManager\/(index\.html)?$/],
      },
    }),
  ],
});
