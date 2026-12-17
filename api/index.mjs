// Trên Vercel, cả API chạy trong một hàm. backend/dist được tạo ở bước build
export { app as default } from '../backend/dist/app.js';
