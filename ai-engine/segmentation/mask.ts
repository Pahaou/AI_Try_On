import type { Mask, Point } from '../types';

const SUBSAMPLES = 4;

/** Nối các điểm bằng đường cong Catmull-Rom hở, đi qua mọi điểm và giữ hai đầu sắc nét. */
export function smoothArc(points: Point[], steps = 6): Point[] {
  const result: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const p0 = points[i - 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const at = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      result.push({ x: at(p0.x, p1.x, p2.x, p3.x), y: at(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

/** Tô các đa giác theo luật chẵn lẻ (đa giác nằm trong thành lỗ), khử răng cưa rồi làm mềm viền. */
export function rasterize(polygons: Point[][], imageWidth: number, imageHeight: number, feather: number): Mask {
  const points = polygons.flat();
  const margin = Math.ceil(feather) * 2 + 1;
  const x = Math.max(0, Math.floor(Math.min(...points.map((p) => p.x))) - margin);
  const y = Math.max(0, Math.floor(Math.min(...points.map((p) => p.y))) - margin);
  const width = Math.max(0, Math.min(imageWidth, Math.ceil(Math.max(...points.map((p) => p.x))) + margin) - x);
  const height = Math.max(0, Math.min(imageHeight, Math.ceil(Math.max(...points.map((p) => p.y))) + margin) - y);
  const alpha = new Float32Array(width * height);

  for (let row = 0; row < height * SUBSAMPLES; row++) {
    const scanY = y + (row + 0.5) / SUBSAMPLES;
    const crossings: number[] = [];
    for (const polygon of polygons) {
      for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i];
        const b = polygon[(i + 1) % polygon.length];
        if (a.y <= scanY !== b.y <= scanY) crossings.push(a.x + ((scanY - a.y) / (b.y - a.y)) * (b.x - a.x) - x);
      }
    }
    crossings.sort((a, b) => a - b);
    const offset = Math.floor(row / SUBSAMPLES) * width;
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const start = Math.max(0, crossings[i]);
      const end = Math.min(width, crossings[i + 1]);
      for (let column = Math.floor(start); column < end; column++) {
        alpha[offset + column] += (Math.min(end, column + 1) - Math.max(start, column)) / SUBSAMPLES;
      }
    }
  }

  const radius = Math.round(feather);
  // Làm mờ hai lượt cho viền chuyển mượt
  for (let pass = 0; radius > 0 && pass < 2; pass++) {
    blurLines(alpha, width, height, 1, width, radius);
    blurLines(alpha, height, width, width, 1, radius);
  }
  return { x, y, width, height, alpha };
}

function blurLines(data: Float32Array, length: number, lines: number, step: number, lineStep: number, radius: number) {
  const line = new Float32Array(length);
  for (let n = 0; n < lines; n++) {
    const start = n * lineStep;
    for (let i = 0; i < length; i++) line[i] = data[start + i * step];
    for (let i = 0; i < length; i++) {
      let sum = 0;
      for (let k = Math.max(0, i - radius); k <= Math.min(length - 1, i + radius); k++) sum += line[k];
      data[start + i * step] = sum / (2 * radius + 1);
    }
  }
}
