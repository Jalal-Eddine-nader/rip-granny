import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // Use relative paths in build output
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
