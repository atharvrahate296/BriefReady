import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname, '..'), '');
  const apiPort = env.API_PORT || env.PORT || '3001';
  const preferredUiPort = Number(env.VITE_PORT || (Number(apiPort) === 3000 ? 3001 : 3000));

  if (preferredUiPort === Number(apiPort)) {
    throw new Error('VITE_PORT and the API port must be different.');
  }

  return {
    root: __dirname,
    plugins: [react()],
    build: {
      // One deterministic output dir for local builds, `npm start`, and Vercel.
      // vercel.json ships client/dist inside the Express function bundle.
      outDir: path.resolve(__dirname, 'dist'),
      emptyOutDir: true,
      // The only chunk above the default 500 kB threshold is the lazy three.js
      // scene (530 kB / ~132 kB gzip), which never blocks first paint.
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          // Keep the initial entry chunk small: vendor code and the lazy-loaded
          // three.js scene each get their own long-term-cacheable file.
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('three')) return 'three';
            if (id.includes('lucide-react')) return 'icons';
            if (id.includes('react-router')) return 'router';
            if (id.includes('react')) return 'react';
            return undefined;
          }
        }
      }
    },
    server: {
      port: preferredUiPort,
      strictPort: true,
      proxy: {
        '/api': {
          target: `http://127.0.0.1:${apiPort}`,
          changeOrigin: true
        }
      }
    }
  };
});
