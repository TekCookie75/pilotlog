import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import fs from 'fs'

// Base path differs between local development and the GitHub Pages production build.
// - dev:     base '/'          -> http://localhost:5173/
// - build:   base '/pilotlog/' -> https://user.github.io/pilotlog/
// - preview: base '/pilotlog/' -> serves the built dist (which was built with /pilotlog/)
//
// IMPORTANT: `command` is 'serve' for BOTH `vite` (dev) AND `vite preview`. Using
// `command === 'serve'` alone made preview use base '/', but dist is built with
// '/pilotlog/', so every /pilotlog/asset request missed -> SPA fallback served
// index.html (text/html MIME) and registerSW.js 404'd. Distinguish real dev from
// preview via Vite 5's `isPreview` so preview matches the built base.
export default defineConfig(({ command, isPreview }) => {
  const isDev = command === 'serve' && !isPreview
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
    resolve: {
      alias: {
        // PouchDB's browser build imports Node's `events` module (e.g.
        // `class Changes extends EE`). Vite would otherwise externalise it to an
        // empty module and the class-extends throws at import time. Point it at the
        // `events` browser polyfill package. Aliased to the package file (not the bare
        // name) to avoid a self-referential alias loop.
        events: 'events/events.js',
      },
    },
    server: {
      // SECURITY: bind to localhost by default. Exposing the Vite dev server on all
      // interfaces (host: true) lets any device — and, per GHSA-67mh-4wv8-2f99 (esbuild),
      // any website the developer visits — reach it and read served source/responses.
      // Opt into LAN exposure (e.g. for on-device mobile testing, Section 22.8) only when
      // needed: `VITE_EXPOSE=1 npm run dev`.
      host:  process.env.VITE_EXPOSE === '1' ? true : 'localhost',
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
