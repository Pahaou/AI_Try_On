import { TryOnError, type Point } from '../types';
import { rgbToOklab } from '../utils/oklab';

// Cơ sở của các ngưỡng: docs/ai-engine.md, mục "Kết quả đo".
const MIN_FACE_WIDTH = 130;
const MAX_YAW = 35;
const MAX_PITCH = 25;
const MIN_HIGHLIGHT = 0.45;
const MAX_BLUR = 0.91;

const degrees = (radians: number) => (radians * 180) / Math.PI;

/** Góc quay trái phải và cúi ngẩng, theo độ, từ ma trận 4x4 lưu theo cột của MediaPipe. */
export function headAngles(matrix: ArrayLike<number>) {
  const [x, y, z] = [matrix[8], matrix[9], matrix[10]];
  return { yaw: degrees(Math.atan2(x, z)), pitch: degrees(Math.atan2(-y, Math.hypot(x, z))) };
}

/**
 * Độ sáng của vùng sáng nhất trong ảnh (bách phân vị 98).
 * Cố ý không đo trên da: da sẫm sẽ bị hiểu nhầm là ảnh thiếu sáng.
 */
export function highlightLevel({ data }: ImageData) {
  const levels: number[] = [];
  const step = 4 * Math.max(1, Math.floor(data.length / 4 / 20_000));
  for (let i = 0; i < data.length; i += step) levels.push(rgbToOklab(data[i], data[i + 1], data[i + 2])[0]);
  levels.sort((a, b) => a - b);
  return levels[Math.floor(levels.length * 0.98)];
}

/**
 * Độ mờ 0..1 của vùng mắt, mũi, miệng: làm mờ thêm rồi xem mất bao nhiêu chi tiết.
 * Là tỷ lệ nên không phụ thuộc độ tương phản của màu da.
 */
export function blurLevel({ data, width, height }: ImageData, face: Point[]) {
  const [left, right, top, bottom] = [face[33].x, face[263].x, face[10].y, face[17].y];
  const x0 = Math.max(0, Math.min(left, right));
  const y0 = Math.max(0, Math.min(top, bottom));
  const columns = 40;
  const size = (Math.min(width, Math.max(left, right)) - x0) / columns;
  const rows = Math.floor((Math.min(height, Math.max(top, bottom)) - y0) / size);

  // Thu về cùng cỡ để kết quả không phụ thuộc độ phân giải ảnh
  const gray = (column: number, row: number) => {
    const i = (Math.floor(y0 + (row + 0.5) * size) * width + Math.floor(x0 + (column + 0.5) * size)) * 4;
    return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  };
  let [original, reblurred] = [0, 0];
  for (let row = 0; row < rows; row++) {
    const line = Array.from({ length: columns }, (_, column) => gray(column, row));
    for (let i = 3; i < columns - 2; i++) {
      original += Math.abs(line[i] - line[i - 1]);
      // Hiệu hai trung bình trượt 5 điểm liền nhau
      reblurred += Math.abs(line[i + 2] - line[i - 3]) / 5;
    }
  }
  return original === 0 ? 1 : reblurred / original;
}

export function assertUsable(image: ImageData, faces: Point[][], matrix: ArrayLike<number> | undefined) {
  if (highlightLevel(image) < MIN_HIGHLIGHT) throw new TryOnError('IMAGE_TOO_DARK');
  if (faces.length === 0) throw new TryOnError('FACE_NOT_FOUND');
  if (faces.length > 1) throw new TryOnError('MULTIPLE_FACES');

  const xs = faces[0].map((point) => point.x);
  if (Math.max(...xs) - Math.min(...xs) < MIN_FACE_WIDTH) throw new TryOnError('FACE_TOO_SMALL');

  if (matrix) {
    const { yaw, pitch } = headAngles(matrix);
    if (Math.abs(yaw) > MAX_YAW || Math.abs(pitch) > MAX_PITCH) throw new TryOnError('POSE_TOO_ANGLED');
  }
  if (blurLevel(image, faces[0]) > MAX_BLUR) throw new TryOnError('IMAGE_BLURRY');
}
