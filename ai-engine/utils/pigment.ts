import type { Lighting, MakeupLayer, Mask, ShadeFinish } from '../types';
import { hexToOklab, oklabToRgb, rgbToOklab } from './oklab';

/** Cách một loại mỹ phẩm bám lên bề mặt. */
export type Pigment = {
  /** Bách phân vị độ sáng trong vùng tô được coi là chỗ ứng với mã màu */
  percentile: number;
  /** Hệ số nhân phần phản sáng có sẵn. Không vẽ thêm điểm sáng mới. */
  highlight: Record<ShadeFinish, number>;
  /** Phần thay đổi độ sáng được áp dụng, 0..1. Chất càng trong thì càng giữ độ sáng của da. */
  body: number;
};

/** Tô màu trực tiếp lên `pixels` (RGBA). Pixel có mask bằng 0 không bị ghi. */
export function applyPigment(
  pixels: Uint8ClampedArray,
  imageWidth: number,
  mask: Mask,
  lighting: Lighting,
  { hexColor, finish, coverage, intensity }: Pick<MakeupLayer, 'hexColor' | 'finish' | 'coverage' | 'intensity'>,
  { percentile, highlight, body }: Pigment
) {
  const strength = Math.max(0, Math.min(1, coverage * intensity));
  if (strength === 0) return;

  const offsets = new Int32Array(mask.alpha.length);
  const labs = new Float64Array(mask.alpha.length * 3);
  const levels = new Float64Array(mask.alpha.length);
  let [covered, solid] = [0, 0];
  for (let i = 0; i < mask.alpha.length; i++) {
    if (mask.alpha[i] <= 0) continue;
    const offset = ((mask.y + Math.floor(i / mask.width)) * imageWidth + mask.x + (i % mask.width)) * 4;
    const lab = rgbToOklab(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
    labs.set(lab, covered * 3);
    offsets[covered++] = i;
    if (mask.alpha[i] > 0.5) levels[solid++] = lab[0];
  }
  if (solid === 0) return;
  const surface = levels.subarray(0, solid).sort()[Math.floor(solid * percentile)];

  // Nhân cả ba kênh OKLab với cùng hệ số tương đương đổi độ phơi sáng của màu
  const shade = hexToOklab(hexColor);
  const shadeL = shade[0] * lighting.gain;
  const shadeA = shade[1] * lighting.gain + lighting.castA;
  const shadeB = shade[2] * lighting.gain + lighting.castB;

  // Nếp gấp và bóng đổ là phép nhân với màu nền, nên nền sẫm tô màu sáng thì chi tiết phải nở ra tương ứng.
  // Phản sáng là phần cộng thêm, nên không bị thu nhỏ khi tô màu sẫm.
  const ratio = shadeL / Math.max(0.05, surface);
  for (let n = 0; n < covered; n++) {
    const i = offsets[n];
    const [l, a, b] = [labs[n * 3], labs[n * 3 + 1], labs[n * 3 + 2]];
    const detail = l - surface;
    const opaque = Math.max(
      0,
      Math.min(1, shadeL + detail * (detail > 0 ? Math.max(1, ratio) * highlight[finish] : ratio))
    );
    const L = l + (opaque - l) * body;
    // Trong bóng tối màu nhạt đi theo độ sáng; phản sáng thì giữ nguyên sắc độ
    const chroma = Math.min(1, L / shadeL);
    const t = mask.alpha[i] * strength;
    const [red, green, blue] = oklabToRgb(l + (L - l) * t, a + (shadeA * chroma - a) * t, b + (shadeB * chroma - b) * t);
    const offset = ((mask.y + Math.floor(i / mask.width)) * imageWidth + mask.x + (i % mask.width)) * 4;
    pixels[offset] = red;
    pixels[offset + 1] = green;
    pixels[offset + 2] = blue;
  }
}
