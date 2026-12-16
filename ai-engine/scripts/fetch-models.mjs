// Tải model MediaPipe và chép WASM vào frontend/public để website tự phục vụ, không gọi CDN.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const target = fileURLToPath(new URL('../../frontend/public/mediapipe/', import.meta.url));
const model = {
  file: 'face_landmarker.task',
  url: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  sha256: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff'
};

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

await mkdir(target, { recursive: true });

const modelPath = join(target, model.file);
const existing = await readFile(modelPath).catch(() => null);
if (!existing || sha256(existing) !== model.sha256) {
  const response = await fetch(model.url);
  if (!response.ok) throw new Error(`Tải ${model.file} thất bại: HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (sha256(data) !== model.sha256) throw new Error(`${model.file} có checksum không khớp: ${sha256(data)}`);
  await writeFile(modelPath, data);
}

const packageDir = dirname(fileURLToPath(import.meta.resolve('@mediapipe/tasks-vision')));
await cp(join(packageDir, 'wasm'), join(target, 'wasm'), { recursive: true });
console.log('Model và WASM đã sẵn sàng trong frontend/public/mediapipe');
