import { defineConfig } from 'vite';
import { pwaPlugin } from './build/pwaPlugin.js';

export default defineConfig({
  plugins: [pwaPlugin()],
  // Relative URLs: the build works under any path, GitHub Pages included.
  base: './',
  build: {
    target: 'es2022',
    // Not dist/ itself: it also holds the asset package of tools/export_assets_package.py.
    outDir: 'dist/web',
    // Phaser's loader is given real files, not data URIs.
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
  },
  test: { include: ['tests/**/*.test.js'] },
});
