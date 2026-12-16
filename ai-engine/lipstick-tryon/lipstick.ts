import type { Lighting, LipstickLayer, Mask, ShadeFinish } from '../types';
import { hexToOklab, oklabToRgb, rgbToOklab, type Lab } from '../utils/oklab';

/** Hệ số nhân phần phản sáng có sẵn trên môi. Không vẽ thêm điểm sáng mới. */
const HIGHLIGHT: Record<ShadeFinish, number> = { MATTE: 0.6, SATIN: 1, SHIMMER: 1.15, GLOSS: 1.3 };

/** Tô son trực tiếp lên `pixels` (RGBA). Pixel có mask bằng 0 không bị ghi. */
export function applyLipstick(
  pixels: Uint8ClampedArray,
  imageWidth: number,
  mask: Mask,
  lighting: Lighting,
  { hexColor, finish, coverage, intensity }: LipstickLayer
) {
  const strength = Math.max(0, Math.min(1, coverage * intensity));
  if (strength === 0) return;

  const covered: { offset: number; alpha: number; lab: Lab }[] = [];
  for (let i = 0; i < mask.alpha.length; i++) {
    const alpha = mask.alpha[i];
    if (alpha <= 0) continue;
    const offset = ((mask.y + Math.floor(i / mask.width)) * imageWidth + mask.x + (i % mask.width)) * 4;
    const lab = rgbToOklab(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
    covered.push({ offset, alpha, lab });
  }
  // Mã màu của son ứng với phần môi được chiếu sáng, nên mốc là bách phân vị 70: cao hơn bóng giữa hai môi
  // hay cả một môi nằm trong bóng, nhưng thấp hơn các đốm phản sáng.
  const levels = covered.filter(({ alpha }) => alpha > 0.5).map(({ lab }) => lab[0]);
  if (levels.length === 0) return;
  levels.sort((a, b) => a - b);
  const lipLightness = levels[Math.floor(levels.length * 0.7)];

  // Nhân cả ba kênh OKLab với cùng hệ số tương đương đổi độ phơi sáng của màu son
  const shade = hexToOklab(hexColor);
  const shadeL = shade[0] * lighting.gain;
  const shadeA = shade[1] * lighting.gain + lighting.castA;
  const shadeB = shade[2] * lighting.gain + lighting.castB;

  // Nếp môi và bóng đổ là phép nhân với màu nền, nên môi sẫm tô màu sáng thì chi tiết phải nở ra tương ứng.
  // Phản sáng là phần cộng thêm, nên không bị thu nhỏ khi tô màu sẫm.
  const ratio = shadeL / Math.max(0.05, lipLightness);
  for (const { offset, alpha, lab } of covered) {
    const detail = lab[0] - lipLightness;
    const L = Math.max(
      0,
      Math.min(1, shadeL + detail * (detail > 0 ? Math.max(1, ratio) * HIGHLIGHT[finish] : ratio))
    );
    // Trong bóng tối màu nhạt đi theo độ sáng; phản sáng thì giữ nguyên sắc độ
    const chroma = Math.min(1, L / shadeL);
    const t = alpha * strength;
    const [r, g, b] = oklabToRgb(
      lab[0] + (L - lab[0]) * t,
      lab[1] + (shadeA * chroma - lab[1]) * t,
      lab[2] + (shadeB * chroma - lab[2]) * t
    );
    pixels[offset] = r;
    pixels[offset + 1] = g;
    pixels[offset + 2] = b;
  }
}
