import { intersect, rasterize, smoothRing } from '../segmentation/mask';
import { faceWidth } from '../segmentation/skin';
import type { Mask, Point } from '../types';
import type { Pigment } from '../utils/pigment';

/** Từ gò má kéo về phía thái dương, theo cách tán má hồng thường gặp. */
const CHEEKS = [
  [117, 118, 101, 205, 187, 147, 123, 116],
  [346, 347, 330, 425, 411, 376, 352, 345]
];

export const BLUSH: Pigment = {
  percentile: 0.5,
  highlight: { MATTE: 0.9, SATIN: 1, SHIMMER: 1.15, GLOSS: 1.2 },
  // Má hồng trong: chủ yếu đổi sắc, ít đổi độ sáng của da
  body: 0.35
};

export function blushMask(face: Point[], skin: Mask, { width, height }: ImageData): Mask {
  const cheeks = CHEEKS.map((cheek) => smoothRing(cheek.map((index) => face[index])));
  return intersect(rasterize(cheeks, width, height, faceWidth(face) * 0.05), skin);
}
