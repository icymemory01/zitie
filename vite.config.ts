import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: {
    watch: {
      // Build tooling, QA captures, temporary packages and editor scratch
      // directories are not app source. Ignoring dot-directories also avoids
      // file-watcher churn from atomic editors on Windows.
      ignored: [
        '**/node_modules/**',
        '**/dist/**',
        '**/.qa/**',
        '**/scripts/**',
        '**/.tooling/**',
        '**/.npm-cache/**',
        '**/.*',
        '**/*.tmp',
        '**/*.log',
      ],
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['favicon.svg', 'favicon.ico', 'icons/apple-touch-icon.png'],
      manifest: {
        name: '见字 · 提笔照见自己',
        short_name: '见字',
        description:
          '一个纯前端的网页字帖：书写、自动评分、字风测评，全部在本机完成。',
        lang: 'zh-CN',
        theme_color: '#f3eee2',
        background_color: '#f3eee2',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json,txt,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
