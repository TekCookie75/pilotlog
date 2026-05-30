import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import fs from 'fs'

// Base path differs between local development and the GitHub Pages production build.
// - dev:   base '/'          -> http://localhost:5173/
// - build: base '/pilotlog/' -> https://user.github.io/pilotlog/
// The command argument ('serve' | 'build') is injected by Vite automatically.
export default defineConfig(({ command }) => {
  const isDev = command === 'serve'
  const base  = isDev ? '/' : '/pilotlog/'

  // Optional: local HTTPS for mobile PWA testing (see Section 22.8).
  // Generate certs with: mkcert localhost 192.168.x.x
  // certs/ is gitignored -- never commit private keys.
  const httpsConfig = (() => {
    try {
      return {
        cert: fs.readFileSync('./certs/localhost+1.pem'),
        key:  fs.readFileSync('./certs/localhost+1-key.pem'),
      }
    } catch { return undefined }   // certs absent -> plain HTTP in dev
  })()

  return {
    base,
    server: {
      host:  true,        // bind to 0.0.0.0 -> reachable from iPhone/iPad on LAN
      https: httpsConfig, // HTTPS when certs present, HTTP otherwise
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        base,
        includeAssets: ['icons/*.png'],
        // Disable the Service Worker during development to allow Vite HMR to work
        // unobstructed. Enable only when explicitly testing PWA behaviour.
        devOptions: { enabled: false },
        manifest: {
          name: 'PilotLog',
          short_name: 'PilotLog',
          description: 'Personal aviation pilot logbook',
          theme_color: '#0F1923',
          background_color: '#0F1923',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: `${base}`,
          scope: `${base}`,
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          navigateFallback: `${base}index.html`,
          navigateFallbackAllowlist: isDev ? [] : [/^\/pilotlog/],
          runtimeCaching: [{
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
          }],
        },
      }),
    ],
  }
})
