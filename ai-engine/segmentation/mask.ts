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

/** Như smoothArc nhưng khép kín. */
export function smoothRing(points: Point[], steps = 6): Point[] {
  const n = points.length;
  // Thêm điểm ở hai đầu để chỗ nối cũng cong đều, rồi bỏ phần thừa
  const arc = smoothArc([points[n - 1], ...points, points[0], points[1]], steps);
  return arc.slice(steps, steps * (n + 1));
}

/** Nhân mask với các mask khác; ngoài vùng của chúng là 0. */
export function intersect(mask: Mask, other: Mask): Mask {
  return combine(mask, other, (alpha, value) => alpha * value);
}

/** Bỏ khỏi mask phần nằm trong mask kia. */
export function subtract(mask: Mask, other: Mask): Mask {
  return combine(mask, other, (alpha, value) => alpha * (1 - value));
}

function combine(mask: Mask, other: Mask, blend: (alpha: number, value: number) => number): Mask {
  const alpha = mask.alpha.map((value, i) => {
    const x = mask.x + (i % mask.width) - other.x;
    const y = mask.y + Math.floor(i / mask.width) - other.y;
    const inside = x >= 0 && y >= 0 && x < other.width && y < other.height;
    return blend(value, inside ? other.alpha[y * other.width + x] : 0);
  });
  return { ...mask, alpha };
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

/** Trung bình trượt, nên thời gian không phụ thuộc bán kính. */
function blurLines(data: Float32Array, length: number, lines: number, step: number, lineStep: number, radius: number) {
  const line = new Float32Array(length);
  for (let n = 0; n < lines; n++) {
    const start = n * lineStep;
    for (let i = 0; i < length; i++) line[i] = data[start + i * step];
    let sum = 0;
    for (let i = 0; i < Math.min(radius, length); i++) sum += line[i];
    for (let i = 0; i < length; i++) {
      if (i + radius < length) sum += line[i + radius];
      if (i > radius) sum -= line[i - radius - 1];
      // Sai số cộng dồn có thể để lại số rất nhỏ ở chỗ đáng lẽ bằng 0
      data[start + i * step] = sum < 1e-6 ? 0 : sum / (2 * radius + 1);
    }
  }
}
