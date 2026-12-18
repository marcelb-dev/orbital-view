import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// GitHub Pages serves this project site from /orbital-view/, not the domain root.
// Hook tests opt into jsdom; service tests stay on the default node environment.
export default defineConfig({
  base: '/orbital-view/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
