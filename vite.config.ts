import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const THEME_COLOR = '#0a0a0a';

export default defineConfig(({ command, isPreview }) => ({
  // Dev runs on `/`; production builds target GitHub Pages at `/gym_project/`.
  // `vite preview` reports command `serve`, so it needs `isPreview` to match the build.
  // Override with VITE_BASE_PATH (e.g. `/` for Cloudflare Pages or Vercel).
  base: process.env.VITE_BASE_PATH ?? (command === 'build' || isPreview ? '/gym_project/' : '/'),
  build: {
    rollupOptions: {
      output: {
        // Libraries change less often than the app, so an update downloads only what is new.
        manualChunks: (id) => {
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react';
          return /[\\/]node_modules[\\/]dexie[\\/]/.test(id) ? 'dexie' : undefined;
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // `prompt` keeps a new version waiting until the app is closed, so an
      // update can never swap assets in the middle of a workout.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      // Icons are already matched by `globPatterns`; avoid duplicate precache entries.
      includeManifestIcons: false,
      manifest: {
        name: 'الكوتش — El-Coach',
        short_name: 'الكوتش',
        description: 'مساعدك الشخصي في الجيم — شغال من غير نت.',
        lang: 'ar-EG',
        dir: 'rtl',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Opens the app when a supplement notification is tapped.
        importScripts: ['sw-notifications.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Exercise pictures the user linked: kept after the first view so they open offline.
        // Few entries, because browsers count a cross-origin image as several MB of quota.
        runtimeCaching: [
          {
            urlPattern: ({ request, sameOrigin }) => request.destination === 'image' && !sameOrigin,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'exercise-media', expiration: { maxEntries: 20 } },
          },
        ],
      },
    }),
  ],
}));
