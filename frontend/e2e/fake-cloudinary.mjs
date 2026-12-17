// Cloudinary giả: giữ ảnh trong bộ nhớ, để E2E không cần khóa thật và không gửi ảnh ra ngoài.
// Chữ ký được kiểm tra trong test của backend.
import { createServer } from 'node:http';

const stored = new Map();

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const action = url.pathname.split('/').pop();
  if (request.method === 'GET') {
    if (!action) return response.end('ok');
    const image = stored.get(`${url.searchParams.get('type')}/${url.searchParams.get('public_id')}`);
    response.writeHead(image ? 200 : 404, { 'Content-Type': 'image/jpeg' });
    return response.end(image);
  }
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const form = await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': request.headers['content-type'] } }).formData();
  const key = `${form.get('type')}/${form.get('public_id')}`;
  if (action === 'upload') stored.set(key, Buffer.from(await form.get('file').arrayBuffer()));
  else stored.delete(key);
  response.writeHead(200, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({ result: 'ok' }));
}).listen(3200);
