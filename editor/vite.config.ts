import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The editor is served from https://mirast03.github.io/schedule-widget/
export default defineConfig({
  base: '/schedule-widget/',
  plugins: [react()],
  // The example schedule is imported from ../schema.
  server: { host: true, fs: { allow: ['..'] } },
})
