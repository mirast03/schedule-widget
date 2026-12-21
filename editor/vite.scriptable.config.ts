import { defineConfig } from 'vite'

// Bundles ios-scriptable/src into one plain script for the Scriptable app:
//   npm run build:scriptable  ->  ios-scriptable/Schedule Widget.js
// The first lines are Scriptable's own settings (icon and color of the script).
export default defineConfig({
  publicDir: false,
  build: {
    outDir: '../ios-scriptable',
    emptyOutDir: false,
    target: 'es2022',
    minify: false,
    lib: {
      entry: '../ios-scriptable/src/entry.ts',
      formats: ['es'],
      fileName: () => 'Schedule Widget.js',
    },
    rollupOptions: {
      output: {
        banner: [
          '// Variables used by Scriptable.',
          '// These must be at the very top of the file. Do not edit.',
          '// icon-color: deep-blue; icon-glyph: calendar-alt;',
          '',
          '// Schedule Widget for iPhone: https://github.com/mirast03/schedule-widget',
          '// Generated from ios-scriptable/src by `npm run build:scriptable`. Edit the sources, not this file.',
        ].join('\n'),
      },
    },
  },
})
