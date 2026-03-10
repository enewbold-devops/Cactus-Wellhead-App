import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],

  // In dev, proxy /api → Express server (which proxies to Azure Functions)
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/agent': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
    },
  },

  // Build output goes to server/public so Express can serve it
  build: {
    outDir: '../server/public',
    emptyOutDir: true,
  },
});
