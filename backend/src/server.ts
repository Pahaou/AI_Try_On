import { app } from './app.js';
import { env } from './config/env.js';
import { cleanUpMedia } from './modules/media/service.js';

app.listen(env.BACKEND_PORT, (error) => {
  if (error) throw error;
  console.log(`API listening on ${env.BACKEND_PORT}`);
});

// shortcut: mỗi tiến trình tự dọn ảnh, tách thành một tác vụ riêng khi chạy nhiều bản backend
const cleanUp = () => cleanUpMedia().catch((error) => console.error('Dọn ảnh thất bại', error));
void cleanUp();
setInterval(cleanUp, 60 * 60_000);
