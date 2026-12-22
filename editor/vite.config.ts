import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The editor is served from https://mirast03.github.io/schedule-widget/
const base = '/schedule-widget/'

export default defineConfig({
  base,
  plugins: [
    react(),
    // Installable app that works offline. A new version is picked up and loaded at once (src/main.tsx).
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Schedule',
        short_name: 'Schedule',
        description: 'Class schedule with widgets',
        lang: 'en',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        theme_color: '#14161c',
        background_color: '#14161c',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        // The iPhone script is offered for copying, so keep it available offline too.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
      },
    }),
  ],
  // The example schedule is imported from ../schema.
  server: { host: true, fs: { allow: ['..'] } },
})
