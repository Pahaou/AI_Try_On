import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // .env nằm ở thư mục gốc của dự án
  const env = loadEnv(mode, '..', ['BACKEND_PORT', 'FRONTEND_PORT']);
  return {
    plugins: [react()],
    server: {
      port: Number(env.FRONTEND_PORT || 5173),
      // Cùng origin với API giống khi chạy sau Nginx, nên không cần CORS
      proxy: { '/api': `http://localhost:${env.BACKEND_PORT || 3000}` }
    }
  };
});
