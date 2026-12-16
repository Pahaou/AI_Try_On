import type { Mask, Point } from '../types';
import { median } from '../utils/median';
import { rgbToOklab, type Lab } from '../utils/oklab';
import { rasterize, smoothRing } from './mask';

const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
];
/** Hai má và sống mũi: ít khi bị tóc, râu hay kính che, nên dùng làm mẫu màu da. */
const SAMPLE_AREAS = [
  [116, 117, 118, 101, 36, 206, 216, 192, 147, 123],
  [345, 346, 347, 330, 266, 426, 436, 416, 376, 352],
  [6, 279, 49]
];

export const faceWidth = (face: Point[]) => Math.hypot(face[454].x - face[234].x, face[454].y - face[234].y);

const FOREHEAD = 0.35;
// Da khác da má tối đa chừng này về sắc (tính trên mỗi đơn vị độ sáng) và độ tối. Đo trên nhãn Face Synthetics.
const HUE_RANGE = 0.08;
const DARK_RANGE = 0.45;

/** Viền khuôn mặt. Điểm cao nhất của Face Mesh nằm giữa trán, nên phần trán được kéo lên gần chân tóc. */
export function faceOutline(face: Point[]): Point[] {
  const [left, right, top] = [face[127], face[356], face[10]];
  const center = { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
  const up = { x: top.x - center.x, y: top.y - center.y };
  const length = up.x ** 2 + up.y ** 2;
  return smoothRing(
    FACE_OVAL.map((index) => {
      const { x, y } = face[index];
      const height = Math.max(0, ((x - center.x) * up.x + (y - center.y) * up.y) / length);
      return { x: x + up.x * height * FOREHEAD, y: y + up.y * height * FOREHEAD };
    })
  );
}

/**
 * Da trong khuôn mặt. Phần lớn tóc, râu và gọng kính bị loại vì màu khác da má của chính người đó;
 * tóc có màu gần giống da thì không phân biệt được.
 */
export function skinMask({ data, width, height }: ImageData, face: Point[]): Mask {
  const colorAt = (x: number, y: number) => {
    const offset = (y * width + x) * 4;
    return rgbToOklab(data[offset], data[offset + 1], data[offset + 2]);
  };
  const samples: Lab[] = [];
  for (const area of SAMPLE_AREAS) {
    const mask = rasterize([area.map((index) => face[index])], width, height, 0);
    const step = Math.max(1, Math.floor(mask.alpha.length / 2000));
    for (let i = 0; i < mask.alpha.length; i += step) {
      if (mask.alpha[i] > 0.99) samples.push(colorAt(mask.x + (i % mask.width), mask.y + Math.floor(i / mask.width)));
    }
  }
  const oval = rasterize([faceOutline(face)], width, height, faceWidth(face) / 80);
  if (samples.length === 0) return oval;
  const [skinL, skinA, skinB] = [0, 1, 2].map((channel) => median(samples.map((lab) => lab[channel])));
  const hueDistance = ([L, a, b]: Lab) =>
    L > 0 ? Math.hypot(a / L - skinA / skinL, b / L - skinB / skinL) : Infinity;
  // Da bóng hoặc hai nguồn sáng khác màu làm sắc da trải rộng: nới khoảng chấp nhận theo chính khuôn mặt đó
  const hueRange = Math.max(HUE_RANGE, 4 * median(samples.map(hueDistance)));

  for (let i = 0; i < oval.alpha.length; i++) {
    if (oval.alpha[i] <= 0) continue;
    const lab = colorAt(oval.x + (i % oval.width), oval.y + Math.floor(i / oval.width));
    const distance = Math.hypot(hueDistance(lab) / hueRange, Math.max(0, 1 - lab[0] / skinL) / DARK_RANGE);
    oval.alpha[i] *= Math.max(0, Math.min(1, (1.2 - distance) / 0.4));
  }
  return oval;
}
