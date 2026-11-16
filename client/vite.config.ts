import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Where the Express server runs during development.
const serverUrl = 'http://localhost:3000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // Lets us write imports like "@/components/ui/button"
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    // Forward API and Socket.IO requests to the Express server, so the browser
    // only ever talks to one address. This avoids CORS and cookie problems.
    proxy: {
      '/api': serverUrl,
      '/socket.io': { target: serverUrl, ws: true },
    },
  },
})
