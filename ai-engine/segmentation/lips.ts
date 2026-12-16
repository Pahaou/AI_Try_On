import type { Mask, Point } from '../types';
import { rasterize, smoothArc } from './mask';

// Chỉ số điểm môi của MediaPipe Face Mesh, đi từ khóe này sang khóe kia.
const OUTER_LOWER = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291];
const OUTER_UPPER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291];
const INNER_LOWER = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308];
const INNER_UPPER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308];

export const LIP_CORNERS = [61, 291] as const;

const ring = (landmarks: Point[], lower: number[], upper: number[]) => [
  ...smoothArc(lower.map((index) => landmarks[index])),
  ...smoothArc(upper.map((index) => landmarks[index])).reverse()
];

export const lipOutline = (landmarks: Point[]) => ring(landmarks, OUTER_LOWER, OUTER_UPPER);

/** Mask môi đã trừ phần trong miệng, nên răng và lưỡi không bị tô. Landmark tính theo pixel. */
export function lipMask(landmarks: Point[], imageWidth: number, imageHeight: number): Mask {
  const [left, right] = LIP_CORNERS.map((index) => landmarks[index]);
  const lipWidth = Math.hypot(right.x - left.x, right.y - left.y);
  return rasterize(
    [lipOutline(landmarks), ring(landmarks, INNER_LOWER, INNER_UPPER)],
    imageWidth,
    imageHeight,
    lipWidth / 100
  );
}
