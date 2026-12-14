import { defineConfig } from 'vite';
import { pwa } from './tools/pwa.mjs';

export default defineConfig({
  base: './',
  plugins: [pwa()],
  server: { port: 5173, host: true },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        // keep the engine in its own long-cacheable chunk
        manualChunks: (id) => (id.includes('node_modules/phaser') ? 'phaser' : undefined),
      },
    },
  },
});
