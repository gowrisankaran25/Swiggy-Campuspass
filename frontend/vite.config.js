import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Local dev, Docker and Railway serve the app from the domain root ("/").
// GitHub Pages project sites live under "/<repo>/" — the Pages workflow sets
// VITE_BASE_PATH=/Swiggy-Campuspass/ so assets, images and routing resolve there.
const base = process.env.VITE_BASE_PATH || '/'

// Prefix hard-coded "/images/..." literals with the deploy base when hosted
// under a sub-path. (Image paths returned by the API are handled in services/api.js.)
function imageBasePlugin(basePath) {
  return {
    name: 'campuspass-image-base',
    enforce: 'pre',
    transform(code, id) {
      if (basePath === '/' || !/\.(jsx?|tsx?)$/.test(id) || !code.includes('/images/')) return null
      // Match only real image file references ("/images/dosa.jpg"), never the
      // "/images/" prefix check used by services/api.js at runtime.
      const rewritten = code.replace(/(["'`])\/images\/(?=[A-Za-z0-9_-])/g, `$1${basePath}images/`)
      return rewritten === code ? null : { code: rewritten, map: null }
    },
  }
}

export default defineConfig({
  base,
  plugins: [imageBasePlugin(base), react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
