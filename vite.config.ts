import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [react(), tailwindcss(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['icone.svg', 'apple-touch-icon.png'],
    workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//] },
    manifest: {
      name: 'TrackHealth', short_name: 'TrackHealth', description: 'Treinos, dieta e evolução em um só lugar.', lang: 'pt-BR',
      theme_color: '#5A3FB5', background_color: '#F8F7FB', display: 'standalone', start_url: '/',
      icons: [
        { src: 'icone-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
  })],
  resolve: { alias: { '@shared': new URL('./shared', import.meta.url).pathname } },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:3333' } },
  build: { chunkSizeWarningLimit: 900 },
})
