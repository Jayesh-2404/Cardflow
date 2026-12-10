import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Production builds call their own origin and vercel.json proxies /api/* to the
 * API, so there is no API URL to inline any more (src/lib/api.ts). VITE_API_URL
 * only overrides the origin during dev, so a missing value is not an error.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
})
