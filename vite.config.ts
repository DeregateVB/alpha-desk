import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { readBuildInfo } from './buildInfo.js'
import { LongestFirst } from './tests/sequencer.ts'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The firms in `balance/stations/`, for tests. The game itself never imports them.
  assetsInclude: ['**/*.gz'],
  define: { __BUILD_INFO__: JSON.stringify(readBuildInfo()) },
  // The map of the game is a page of its own, so every merge puts the newest one online.
  build: { rolldownOptions: { input: ['index.html', 'map.html'] } },
  test: {
    // Some tests play thousands of ticks. Next to others on a busy computer they take several times as long.
    // So this limit only ends a test that hangs, and no test needs one of its own below it.
    testTimeout: 600_000,
    // One core stays idle otherwise.
    maxWorkers: '100%',
    sequence: { sequencer: LongestFirst },
    // `npm run test:quick` leaves these out.
    tags: [{ name: 'slow', description: 'Plays the game for more than about 3 s.' }],
  },
})
