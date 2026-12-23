import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/iss-tracker-hub/",
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "ISS Tracker",
        short_name: "ISS Tracker",
        description: "See where the International Space Station is right now",
        theme_color: "#05070d",
        background_color: "#05070d",
        display: "standalone",
        icons: [192, 512].map((size) => ({
          src: `icons/icon-${size}.png`,
          sizes: `${size}x${size}`,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,woff2}"],
        cleanupOutdatedCaches: true,
        // The Earth textures and the station model are large, so keep them after the first visit.
        runtimeCaching: [
          {
            urlPattern: /\.(?:jpg|png|webp|glb)$/,
            handler: "CacheFirst",
            options: { cacheName: "scene", expiration: { maxEntries: 20 } },
          },
        ],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 900 },
});
