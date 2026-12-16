import { rasterize } from '../segmentation/mask';
import type { Lighting, Point } from '../types';
import { median } from './median';
import { rgbToOklab, type Lab } from './oklab';

const EYES = [
  { contour: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], iris: [469, 470, 471, 472] },
  { contour: [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466], iris: [474, 475, 476, 477] }
];

// Trung vị trên ảnh studio sáng đều (docs/ai-engine.md). Bỏ qua lệch màu nhỏ hơn CAST_NOISE vì phép đo có nhiễu.
const STUDIO_SCLERA = 0.67;
const CAST_NOISE = 0.015;
const MAX_CAST = 0.03;
// Lòng trắng mắt vốn hơi ấm: sắc độ tự nhiên tính trên mỗi đơn vị độ sáng
const NATURAL_A = 0.033;
const NATURAL_B = 0.049;
const MIN_PIXELS = 30;

export const NEUTRAL: Lighting = { gain: 1, castA: 0, castB: 0 };

/**
 * Ước lượng ánh sáng từ lòng trắng mắt, vì màu của nó gần như không phụ thuộc màu da.
 * Không thấy đủ lòng trắng thì coi như ánh sáng trung tính thay vì đoán.
 */
export function estimateLighting({ data, width, height }: ImageData, landmarks: Point[]): Lighting {
  const samples: Lab[] = [];
  for (const { contour, iris } of EYES) {
    const eye = rasterize([contour.map((index) => landmarks[index])], width, height, 0);
    const ring = iris.map((index) => landmarks[index]);
    const center = { x: (ring[0].x + ring[2].x) / 2, y: (ring[0].y + ring[2].y) / 2 };
    // Nới 25% để tránh viền tối của tròng đen
    const radius = 1.25 * Math.max(...ring.map((p) => Math.hypot(p.x - center.x, p.y - center.y)));
    for (let i = 0; i < eye.alpha.length; i++) {
      if (eye.alpha[i] < 0.99) continue;
      const x = eye.x + (i % eye.width);
      const y = eye.y + Math.floor(i / eye.width);
      if (Math.hypot(x - center.x, y - center.y) < radius) continue;
      const offset = (y * width + x) * 4;
      samples.push(rgbToOklab(data[offset], data[offset + 1], data[offset + 2]));
    }
  }
  if (samples.length < MIN_PIXELS) return NEUTRAL;

  // Bỏ nửa tối hơn: lông mi, bóng mí mắt, khóe mắt
  const bright = samples.sort((a, b) => b[0] - a[0]).slice(0, samples.length >> 1);
  const [L, castA, castB] = [0, 1, 2].map((channel) => median(bright.map((lab) => lab[channel])));
  const cast = (value: number) => Math.sign(value) * Math.min(MAX_CAST, Math.max(0, Math.abs(value) - CAST_NOISE));
  return {
    gain: Math.max(0.35, Math.min(1, L / STUDIO_SCLERA)),
    castA: cast(castA - NATURAL_A * L),
    castB: cast(castB - NATURAL_B * L)
  };
}
