import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  publicDir: 'assets',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  optimizeDeps: {
    exclude: ['@dimforge/rapier3d-compat'],
  },
  server: {
    port: 5173,
    // Windows: copying large files into these folders while Vite runs crashes the watcher (EBUSY)
    watch: {
      ignored: ['**/docs/**', '**/assets/rhosgobel/**', '**/dist/**'],
    },
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  build: {
    target: 'esnext',
    sourcemap: true,
  },
});
