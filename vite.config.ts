import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { readBuildInfo } from './buildInfo.js'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __BUILD_INFO__: JSON.stringify(readBuildInfo()) },
  // The map of the game is a page of its own, so every merge puts the newest one online.
  build: { rolldownOptions: { input: ['index.html', 'map.html'] } },
  // Some tests play thousands of ticks, which takes a slow computer more than 5 s.
  test: { testTimeout: 30_000 },
})
