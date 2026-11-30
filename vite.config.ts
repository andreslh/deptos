import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En GitHub Pages el sitio vive en /deptos/. En local y en otros hosts, en /.
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
const base = env?.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
