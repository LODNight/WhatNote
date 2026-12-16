import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['favicon.svg', 'icons/icon-192.svg', 'icons/icon-512.svg'],
      manifest: {
        name: 'WhatNote — Cá nhân & Lớp học',
        short_name: 'WhatNote',
        description: 'Sổ tay quản lý cá nhân (Chi tiêu, Lịch & việc, Mục tiêu) và hub lớp học WhatNote',
        theme_color: '#FAFAFA',
        background_color: '#FAFAFA',
        display: 'standalone',
        start_url: '/',
        lang: 'vi',
        icons: [
          {
            src: '/icons/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: '/icons/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/class/, /^\/admin/, /^\/preview\//, /^\/api\//, /^\/css\//, /^\/js\//]
      }
    })
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/preview': 'http://127.0.0.1:3000',
      '/class.html': 'http://127.0.0.1:3000',
      '/admin.html': 'http://127.0.0.1:3000',
      '/css': 'http://127.0.0.1:3000',
      '/js': 'http://127.0.0.1:3000'
    }
  }
});
