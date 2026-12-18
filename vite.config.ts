import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves the site from https://egoistle.github.io/statsraiser/,
  // so every asset path has to start with /statsraiser/.
  base: '/statsraiser/',
})
