import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname, '..'), '');
  const apiPort = env.API_PORT || env.PORT || '3001';
  const preferredUiPort = Number(env.VITE_PORT || (Number(apiPort) === 3000 ? 3001 : 3000));
  const isVercel = process.env.VERCEL === '1';

  if (preferredUiPort === Number(apiPort)) {
    throw new Error('VITE_PORT and the API port must be different.');
  }

  return {
    root: __dirname,
    plugins: [react()],
    build: {
      // Vercel serves static assets from public/; local builds keep client/dist.
      outDir: isVercel
        ? path.resolve(__dirname, '..', 'public')
        : path.resolve(__dirname, 'dist'),
      emptyOutDir: true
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
