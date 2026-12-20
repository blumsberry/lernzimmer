import { fileURLToPath, URL } from "node:url"
import vue from "@vitejs/plugin-vue"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"

// Приложение лежит в web/, готовый сайт — в dist/ (его и выкладывает Vercel вместе с функциями из api/).
// Контент приходит из API (база Neon), в сборку он не попадает.
export default defineConfig({
  root: "web",
  json: { stringify: true },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
  server: {
    // локально API отдаёт scripts/local-api.ts (PGlite вместо Neon): npm run api:local
    proxy: { "/api": "http://localhost:4174" },
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./web/src", import.meta.url)) },
  },
  plugins: [
    vue(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["icon-192.png", "icon-512.png", "icon-maskable-512.png"],
      manifest: {
        name: "Lernzimmer",
        short_name: "Lernzimmer",
        description: "Тексты, задания и тренажёры для немецкого",
        lang: "ru",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#FFF1F4",
        theme_color: "#FFF1F4",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // оболочка приложения — заранее; контент из API — по мере загрузки (главы докачиваются сами)
        globPatterns: ["**/*.{js,css,html,woff2,png,webmanifest}"],
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/oauth\//, /^\/\.well-known\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // список текстов: свежий из сети, без сети — из кэша
            urlPattern: ({ url }) => url.pathname === "/api/content" && !url.searchParams.has("h"),
            handler: "NetworkFirst",
            options: { cacheName: "lz-meta", networkTimeoutSeconds: 4, expiration: { maxEntries: 4 } },
          },
          {
            // глоссарий, словарь и главы с меткой версии не меняются — берём из кэша
            urlPattern: ({ url }) => (url.pathname === "/api/text" || url.pathname === "/api/content") && url.searchParams.has("h"),
            handler: "CacheFirst",
            options: { cacheName: "lz-content", expiration: { maxEntries: 300 }, cacheableResponse: { statuses: [200] } },
          },
        ],
      },
    }),
  ],
})
