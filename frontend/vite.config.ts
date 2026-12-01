import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Two apps from one codebase, served on separate domains in production:
 *   public site → `vite`              (index.html, dist/public)
 *   admin CMS   → `vite --mode admin` (admin.html, dist/admin)
 * Each dev server proxies /api and /uploads so the app and API share one origin, matching
 * production (Nginx), which keeps the staff refresh-token cookie host-only and SameSite=Strict.
 */
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:3000'

/** Dev-only: serve admin.html for client-side routes (Vite's default fallback is index.html). */
const adminSpaFallback = (): Plugin => ({
  name: 'admin-spa-fallback',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const path = req.url?.split('?')[0] ?? '/'
      const isPage = req.headers.accept?.includes('text/html') && !path.includes('.') && !/^\/(api|uploads|@|src|node_modules)/.test(path)
      if (isPage) req.url = '/admin.html'
      next()
    })
  },
})

export default defineConfig(({ mode }) => {
  const admin = mode === 'admin'
  return {
    plugins: [react(), tailwindcss(), ...(admin ? [adminSpaFallback()] : [])],
    server: {
      port: admin ? 5174 : 5173,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: false },
        '/uploads': { target: apiTarget, changeOrigin: false },
      },
    },
    build: {
      outDir: admin ? 'dist/admin' : 'dist/public',
      emptyOutDir: true,
      rollupOptions: { input: admin ? 'admin.html' : 'index.html' },
    },
  }
})
