import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  root: 'frontend',
  plugins: [react(), tailwind()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: { output: { manualChunks: { motion: ['motion/react'], validation: ['zod'] } } },
  },
  server: { proxy: { '/api': 'http://127.0.0.1:4173', '/uploads': 'http://127.0.0.1:4173' } },
})
