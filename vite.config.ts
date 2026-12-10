import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import basicSsl from "@vitejs/plugin-basic-ssl";

export default defineConfig({
  // GitHub Pages publica em /nome-do-repo/ (o workflow passa BASE_PATH)
  base: process.env.BASE_PATH || "/",
  server: { port: Number(process.env.PORT) || 5190, strictPort: true },
  plugins: [
    // HTTPS local opcional (câmera e compartilhar no celular exigem https): HTTPS=1 npm run dev
    ...(process.env.HTTPS ? [basicSsl()] : []),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/*.png"],
      manifest: {
        name: "Platinou ou Amarelou?",
        short_name: "Platinou?",
        description: "Simulador de cabelo do campeonato dos primos",
        theme_color: "#0d0d12",
        background_color: "#0d0d12",
        display: "standalone",
        orientation: "portrait",
        lang: "pt-BR",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg}"],
        globIgnores: ["wasm/**", "models/**"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes("/models/") || url.pathname.includes("/wasm/"),
            handler: "CacheFirst",
            options: { cacheName: "ia-modelos", expiration: { maxEntries: 20 } },
          },
        ],
      },
    }),
  ],
  test: { environment: "node" },
});
