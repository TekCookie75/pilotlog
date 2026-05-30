import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'

// Base path differs between local development and the GitHub Pages production build.
// - dev:   base '/'          -> http://localhost:5173/
// - build: base '/pilotlog/' -> https://user.github.io/pilotlog/
// The command argument ('serve' | 'build') is injected by Vite automatically.
//
// NOTE (Phase 1): the vite-plugin-pwa integration is added in Phase 7. This config
// intentionally contains only the base path + dev server settings for now so that
// HMR is unobstructed during early development.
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
    ],
  }
})
