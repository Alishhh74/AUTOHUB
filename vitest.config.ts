import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  test: { include: ['frontend/**/*.test.tsx', 'backend/**/*.test.ts'], testTimeout: 15000 },
})
