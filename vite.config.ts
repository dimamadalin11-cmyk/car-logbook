import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Car Logbook',
        short_name: 'Car Logbook',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Backups and the calendar feed always come from the server, never from the cache.
        navigateFallbackDenylist: [/^\/api\//, /^\/feed\//],
      },
    }),
  ],
  server: { proxy: { '/api': 'http://localhost:8484', '/feed': 'http://localhost:8484', '/probe': 'http://localhost:8484' } },
  test: { include: ['tests/unit/**/*.test.ts'] },
})
