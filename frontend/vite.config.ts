import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // .env nằm ở thư mục gốc của dự án
  const env = loadEnv(mode, '..', ['BACKEND_PORT', 'FRONTEND_PORT']);
  return {
    plugins: [react()],
    // Engine được import động; không khai báo trước thì lần thử đầu ở môi trường dev sẽ tải lại cả trang
    optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
    server: {
      port: Number(env.FRONTEND_PORT || 5173),
      // Trên Windows, Vite sập khi theo dõi file mà Chrome đang khóa trong kết quả test
      watch: { ignored: ['**/e2e/**'] },
      // Cùng origin với API giống khi chạy sau Nginx, nên không cần CORS
      proxy: { '/api': `http://localhost:${env.BACKEND_PORT || 3000}` }
    }
  };
});
