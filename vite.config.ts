import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Some tests play thousands of ticks, which takes a slow computer more than 5 s.
  test: { testTimeout: 30_000 },
})
