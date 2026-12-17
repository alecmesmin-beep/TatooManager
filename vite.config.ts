import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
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
        theme_color: "#182a2c",
        background_color: "#f8f6f1",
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
        globPatterns: ["**/*.{html,js,css,png,svg,webmanifest}"],
        navigateFallback: "index.html",
        navigateFallbackAllowlist: [/^\/TatooManager\/(index\.html)?$/],
      },
    }),
  ],
});
