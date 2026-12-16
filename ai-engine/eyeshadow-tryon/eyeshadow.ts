import { BROWS, EYES } from '../segmentation/eyes';
import { intersect, rasterize, smoothArc, subtract } from '../segmentation/mask';
import { faceWidth } from '../segmentation/skin';
import type { Mask, Point } from '../types';
import type { Pigment } from '../utils/pigment';

export const EYESHADOW: Pigment = {
  percentile: 0.6,
  highlight: { MATTE: 0.8, SATIN: 1, SHIMMER: 1.3, GLOSS: 1.3 },
  body: 1
};

/** Các dải lồng nhau từ mí mắt lên gần chân mày. Trung bình của chúng đậm ở mí và nhạt dần lên trên. */
const BANDS = [0.35, 0.5, 0.65, 0.8];

export function eyeshadowMask(face: Point[], skin: Mask, { width, height }: ImageData): Mask {
  const points = (indexes: number[]) => indexes.map((index) => face[index]);
  const bands = BANDS.map((reach) =>
    rasterize(
      EYES.map(({ upperLid, brow }) => {
        const lid = points(upperLid);
        const top = points(brow);
        const edge = lid.map((point, i) => ({
          x: point.x + (top[i].x - point.x) * reach,
          y: point.y + (top[i].y - point.y) * reach
        }));
        return [...smoothArc(lid), ...smoothArc(edge).reverse()];
      }),
      width,
      height,
      faceWidth(face) / 100
    )
  );
  // Dải cao nhất bao trọn các dải còn lại
  const mask = bands[bands.length - 1];
  for (let i = 0; i < mask.alpha.length; i++) {
    const x = mask.x + (i % mask.width);
    const y = mask.y + Math.floor(i / mask.width);
    let sum = 0;
    for (const band of bands) {
      const [column, row] = [x - band.x, y - band.y];
      if (column >= 0 && row >= 0 && column < band.width && row < band.height) sum += band.alpha[row * band.width + column];
    }
    mask.alpha[i] = sum / bands.length;
  }
  const excluded = rasterize([...EYES.map(({ contour }) => points(contour)), ...BROWS.map(points)], width, height, 0);
  return subtract(intersect(mask, skin), excluded);
}
