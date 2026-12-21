import { defineConfig } from 'vitest/config'

// Tests of the editor and of the iPhone widget script (which shares the editor's core).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', '../ios-scriptable/test/**/*.test.ts'],
  },
  server: { fs: { allow: ['..'] } },
})
