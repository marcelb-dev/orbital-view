import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// GitHub Pages serves this project site from /orbital-view/, not the domain root.
// Hook tests opt into jsdom; service tests stay on the default node environment.
export default defineConfig({
  base: '/orbital-view/',
  plugins: [react()],
  // globe.gl depends on Three.js, so the app bundle is larger than Vite's 500 kB hint.
  build: {
    chunkSizeWarningLimit: 2500,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
