import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  build: {
    // Split heavy vendors so they cache across deploys and only
    // download when a page actually needs them (Leaflet via lazy map).
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          leaflet: ['leaflet'],
          socket: ['socket.io-client'],
        },
      },
    },
  },
});
