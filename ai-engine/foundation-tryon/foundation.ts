import { BROWS, EYES } from '../segmentation/eyes';
import { lipOutline } from '../segmentation/lips';
import { intersect, rasterize, smoothRing, subtract } from '../segmentation/mask';
import { faceOutline, faceWidth } from '../segmentation/skin';
import type { Mask, Point } from '../types';
import type { Pigment } from '../utils/pigment';

export const FOUNDATION: Pigment = {
  percentile: 0.5,
  highlight: { MATTE: 0.8, SATIN: 1, SHIMMER: 1.1, GLOSS: 1.15 },
  body: 1
};

const EDGE = 0.06;

/** Da mặt trừ mắt, chân mày và môi, nhạt dần về phía viền mặt như khi tán kem ra chân tóc và xương hàm. */
export function foundationMask(face: Point[], skin: Mask, { width, height }: ImageData): Mask {
  const size = faceWidth(face);
  const points = (indexes: number[]) => smoothRing(indexes.map((index) => face[index]));
  const features = [...EYES.map(({ contour }) => points(contour)), ...BROWS.map(points), lipOutline(face)];
  const spread = rasterize([faceOutline(face)], width, height, size * EDGE);
  // Sau khi làm mờ, ngay trên viền là 0,5. Kéo về 0 để không tô ra ngoài.
  spread.alpha = spread.alpha.map((value) => Math.max(0, value * 2 - 1));
  return subtract(intersect(spread, skin), rasterize(features, width, height, size / 100));
}
