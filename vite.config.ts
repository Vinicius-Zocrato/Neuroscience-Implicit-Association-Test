import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build`         -> dist/        (multi-file site, for GitHub Pages)
// `npm run build:single`  -> dist-single/ (one self-contained index.html you can open by double-clicking)
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  return {
    // Relative base: works on any GitHub Pages sub-path and when opened from disk.
    base: './',
    plugins: [react(), ...(single ? [viteSingleFile()] : [])],
    build: {
      outDir: single ? 'dist-single' : 'dist',
      emptyOutDir: true,
    },
    test: {
      include: ['src/**/*.test.ts'],
    },
  }
})
