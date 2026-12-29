import path from 'node:path';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'prompt',
      injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,webp,png,svg,woff2}'] },
      manifest: {
        name: 'CampusOrbit',
        short_name: 'CampusOrbit',
        description: 'See where UP Mindanao ikot jeeps were last seen, even with weak signal.',
        start_url: '/',
        display: 'standalone',
        background_color: '#7b1113',
        theme_color: '#7b1113',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      '@shared': path.resolve(import.meta.dirname, '../SHARED'),
    },
  },
  server: {
    fs: { allow: ['.', '../SHARED'] },
    // changeOrigin stays off so the API sees the page's own address and accepts its writes.
    proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: false } },
  },
  test: { environment: 'jsdom', setupFiles: ['./src/test/setup.js'], globals: true },
});
