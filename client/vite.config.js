import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During development every /api request is forwarded to the Express server,
// so the browser only ever talks to http://localhost:5173.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
