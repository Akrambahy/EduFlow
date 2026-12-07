import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendTarget = env.VITE_BACKEND_ORIGIN || 'http://localhost:8080'
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        // VITE_API_BASE_URL is the frontend request path (for example,
        // /api/v1). The proxy target is the backend origin; paths pass through unchanged.
        '/api': {
          target: backendTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
