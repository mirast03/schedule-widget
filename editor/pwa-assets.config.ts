import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Generates the app icons in public/ from public/favicon.svg: npx pwa-assets-generator
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: '#14161c' } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#14161c' } },
  },
  images: ['public/favicon.svg'],
})
