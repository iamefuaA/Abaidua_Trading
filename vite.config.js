import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// Three pages, same file names as the original static site:
// index.html (shop), policies.html, abaidua-manage-97x.html (admin)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        policies: resolve(__dirname, 'policies.html'),
        manage: resolve(__dirname, 'abaidua-manage-97x.html'),
      },
    },
  },
})
