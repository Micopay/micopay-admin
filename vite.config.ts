import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, /api/admin se reenvía al backend local si VITE_API_MODE=http.
// En producción lo hace el Worker de Cloudflare (mismo origen).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react()],
    server: {
      port: 5174,
      proxy: env.VITE_API_TARGET
        ? { '/api/admin': { target: env.VITE_API_TARGET, changeOrigin: true } }
        : undefined,
    },
  };
});
