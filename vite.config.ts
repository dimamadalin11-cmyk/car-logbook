import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8484', '/feed': 'http://localhost:8484', '/probe': 'http://localhost:8484' } },
  test: { include: ['tests/unit/**/*.test.ts'] },
})
