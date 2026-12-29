import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function pwaScopeHeadersPlugin() {
  return {
    name: 'mesob-pwa-sw-headers',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/vip/sw.js') {
          res.setHeader('Service-Worker-Allowed', '/vip');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (req.url === '/admin/sw.js') {
          res.setHeader('Service-Worker-Allowed', '/admin');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/vip/sw.js') {
          res.setHeader('Service-Worker-Allowed', '/vip');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (req.url === '/admin/sw.js') {
          res.setHeader('Service-Worker-Allowed', '/admin');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    pwaScopeHeadersPlugin(),
  ],
});
