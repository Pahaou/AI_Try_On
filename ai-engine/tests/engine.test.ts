import { describe, expect, it } from 'vitest';
import { BLUSH, blushMask } from '../blush-tryon/blush';
import { eyeshadowMask } from '../eyeshadow-tryon/eyeshadow';
import { assertUsable, blurLevel, headAngles } from '../face-detection/quality';
import { foundationMask } from '../foundation-tryon/foundation';
import { LIPSTICK } from '../lipstick-tryon/lipstick';
import { lipMask } from '../segmentation/lips';
import { rasterize } from '../segmentation/mask';
import { skinMask } from '../segmentation/skin';
import type { MakeupLayer, Mask, Point } from '../types';
import { estimateLighting, NEUTRAL } from '../utils/lighting';
import { hexToOklab, oklabToRgb, rgbToOklab } from '../utils/oklab';
import { applyPigment } from '../utils/pigment';
// Điểm MediaPipe nhận ra trên khuôn mặt vẽ của bộ test E2E, không phải người thật
import drawnFace from './face-landmarks.json';

const image = (width: number, height: number, color: (x: number, y: number) => number[]) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([...color(i % width, Math.floor(i / width)), 255], i * 4);
  return { data, width, height } as ImageData;
};
const rect = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 }
];
const at = (mask: Mask, x: number, y: number) => mask.alpha[(y - mask.y) * mask.width + (x - mask.x)] ?? 0;
const layer = (changes: Partial<MakeupLayer> = {}): MakeupLayer => ({
  type: 'LIPSTICK',
  hexColor: '#A84F58',
  finish: 'SATIN',
  coverage: 1,
  intensity: 1,
  ...changes
});

describe('OKLab', () => {
  it('chuyển đổi hai chiều không đổi màu', () => {
    for (const [r, g, b] of [[0, 0, 0], [255, 255, 255], [168, 79, 88], [12, 200, 40]]) {
      expect(oklabToRgb(...rgbToOklab(r, g, b)).map(Math.round)).toEqual([r, g, b]);
    }
  });

  it('khớp giá trị chuẩn và từ chối hex sai', () => {
    const [L, a, b] = hexToOklab('#FF0000');
    expect([L, a, b].map((value) => +value.toFixed(3))).toEqual([0.628, 0.225, 0.126]);
    expect(() => hexToOklab('red')).toThrow(RangeError);
  });
});

describe('mask', () => {
  it('tính đúng diện tích, kể cả cạnh lẻ pixel và lỗ bên trong', () => {
    const area = (mask: Mask) => mask.alpha.reduce((sum, value) => sum + value, 0);
    expect(area(rasterize([rect(10.5, 10, 20.25, 20)], 50, 50, 0))).toBeCloseTo(97.5, 3);
    const ring = rasterize([rect(10, 10, 30, 30), rect(15, 15, 25, 25)], 50, 50, 0);
    expect(area(ring)).toBeCloseTo(300, 3);
    expect(at(ring, 20, 20)).toBe(0);
  });

  it('không vượt ra ngoài ảnh', () => {
    const mask = rasterize([rect(-10, -10, 8, 8)], 20, 20, 2);
    expect([mask.x, mask.y]).toEqual([0, 0]);
    expect(mask.x + mask.width).toBeLessThanOrEqual(20);
    expect(rasterize([rect(-20, -20, -10, -10)], 20, 20, 0).alpha).toHaveLength(0);
  });

  it('mask môi phủ hai môi và chừa khoang miệng', () => {
    // Môi nhân tạo: viền ngoài rộng 100, viền trong là khoang miệng mở cao 16
    const landmarks: Point[] = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
    const arc = (ids: number[], halfWidth: number, height: number) =>
      ids.forEach((id, i) => {
        const t = (i / (ids.length - 1)) * Math.PI;
        landmarks[id] = { x: 100 - halfWidth * Math.cos(t), y: 100 + height * Math.sin(t) };
      });
    arc([61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291], 50, 25);
    arc([61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291], 50, -20);
    arc([78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308], 40, 8);
    arc([78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308], 40, -8);
    const mask = lipMask(landmarks, 200, 200);
    expect(at(mask, 100, 100)).toBe(0);
    expect(at(mask, 100, 116)).toBeCloseTo(1, 5);
    expect(at(mask, 100, 86)).toBeCloseTo(1, 5);
    expect(at(mask, 100, 130)).toBe(0);
  });
});

describe('tô son', () => {
  // Môi có các vệt phản sáng mảnh, chiếm một phần tư diện tích
  const lips = image(60, 40, (x) => (x % 4 < 1 ? [190, 120, 115] : [165, 98, 95]));
  const mask = rasterize([rect(15, 12, 45, 28)], 60, 40, 1);
  const render = (changes?: Partial<MakeupLayer>, lighting = NEUTRAL) => {
    const pixels = new Uint8ClampedArray(lips.data);
    applyPigment(pixels, 60, mask, lighting, layer(changes), LIPSTICK);
    return pixels;
  };
  const labAt = (pixels: Uint8ClampedArray, x: number, y: number) => {
    const i = (y * 60 + x) * 4;
    return rgbToOklab(pixels[i], pixels[i + 1], pixels[i + 2]);
  };

  it('giữ nguyên từng byte ngoài mask', () => {
    const result = render();
    let changed = 0;
    for (let i = 0; i < 60 * 40; i++) {
      const same = [0, 1, 2, 3].every((c) => result[i * 4 + c] === lips.data[i * 4 + c]);
      if (at(mask, i % 60, Math.floor(i / 60)) > 0 && i % 60 >= mask.x && i % 60 < mask.x + mask.width) changed += +!same;
      else expect(same).toBe(true);
    }
    expect(changed).toBeGreaterThan(400);
  });

  it('cường độ 0 không đổi ảnh, cường độ cao hơn gần màu son hơn', () => {
    expect(render({ intensity: 0 })).toEqual(lips.data);
    const shade = hexToOklab('#A84F58');
    const distance = (intensity: number) => {
      const lab = labAt(render({ intensity }), 30, 20);
      return Math.hypot(lab[1] - shade[1], lab[2] - shade[2]);
    };
    expect(distance(0.5)).toBeLessThan(distance(0.2));
    expect(distance(1)).toBeLessThan(0.01);
  });

  it('giữ vân môi, son lì giảm phản sáng và son bóng tăng', () => {
    const contrast = (pixels: Uint8ClampedArray) => labAt(pixels, 28, 20)[0] - labAt(pixels, 30, 20)[0];
    const original = contrast(lips.data);
    expect(contrast(render())).toBeCloseTo(original, 2);
    expect(contrast(render({ finish: 'MATTE' }))).toBeLessThan(original * 0.9);
    expect(contrast(render({ finish: 'GLOSS' }))).toBeGreaterThan(original * 1.1);
  });

  it('môi sẫm tô màu sáng vẫn giữ chiều sâu của nếp môi', () => {
    // Nếp môi tối theo cùng một tỷ lệ ở môi sẫm và môi sáng
    const relativeDepth = (base: number[]) => {
      const source = image(60, 40, (x) => (x % 4 < 1 ? base.map((c) => c * 0.6) : base).map(Math.round));
      const pixels = new Uint8ClampedArray(source.data);
      applyPigment(pixels, 60, mask, NEUTRAL, layer(), LIPSTICK);
      return labAt(pixels, 28, 20)[0] / labAt(pixels, 30, 20)[0];
    };
    expect(relativeDepth([80, 50, 45])).toBeCloseTo(relativeDepth([210, 140, 135]), 1);
    expect(relativeDepth([80, 50, 45])).toBeLessThan(0.87);
  });

  it('đường tối giữa hai môi không làm cả môi sáng lên', () => {
    const source = image(60, 40, (_, y) => (y >= 18 && y < 21 ? [60, 25, 25] : [180, 110, 105]));
    const pixels = new Uint8ClampedArray(source.data);
    applyPigment(pixels, 60, mask, NEUTRAL, layer(), LIPSTICK);
    expect(labAt(pixels, 30, 25)[0]).toBeCloseTo(hexToOklab('#A84F58')[0], 2);
  });

  it('một môi trong bóng không làm môi được chiếu sáng bị nhạt đi', () => {
    const source = image(60, 40, (_, y) => (y < 21 ? [60, 35, 30] : [170, 115, 105]));
    const pixels = new Uint8ClampedArray(source.data);
    const shadowed = rasterize([rect(15, 10, 45, 30)], 60, 40, 1);
    applyPigment(pixels, 60, shadowed, NEUTRAL, layer(), LIPSTICK);
    expect(labAt(pixels, 30, 25)[0]).toBeCloseTo(hexToOklab('#A84F58')[0], 2);
    expect(labAt(pixels, 30, 15)[0]).toBeLessThan(0.35);
  });

  it('ảnh tối cho màu son tối hơn', () => {
    const dim = labAt(render({}, { ...NEUTRAL, gain: 0.7 }), 30, 20);
    expect(dim[0]).toBeLessThan(labAt(render(), 30, 20)[0] - 0.1);
  });
});

describe('vùng da, má, mắt và nền', () => {
  const [WIDTH, HEIGHT] = [400, 500];
  const SKIN = [205, 160, 135];
  const face: Point[] = Array.from({ length: 478 }, (_, i) => ({ x: drawnFace[i * 2], y: drawnFace[i * 2 + 1] }));
  const plain = image(WIDTH, HEIGHT, () => SKIN);
  const alphaAt = (mask: Mask, { x, y }: Point) =>
    x < mask.x || y < mask.y || x >= mask.x + mask.width || y >= mask.y + mask.height ? 0 : at(mask, x, y);
  const middle = (a: number, b: number) => ({
    x: Math.round((face[a].x + face[b].x) / 2),
    y: Math.round((face[a].y + face[b].y) / 2)
  });
  const masks = (source: ImageData) => {
    const skin = skinMask(source, face);
    return {
      skin,
      blush: blushMask(face, skin, source),
      eyeshadow: eyeshadowMask(face, skin, source),
      foundation: foundationMask(face, skin, source)
    };
  };
  const { blush, eyeshadow, foundation } = masks(plain);
  const eyes = [middle(159, 145), middle(386, 374)];
  const brows = [middle(52, 105), middle(282, 334)];
  const lips = [middle(0, 13), middle(14, 17)];
  const nose = face[1];
  const cheeks = [face[205], face[425]];

  it('kem nền phủ má, mũi và trán, chừa mắt, chân mày và môi', () => {
    for (const point of [...cheeks, nose, face[10]]) expect(alphaAt(foundation, point)).toBeGreaterThan(0.95);
    for (const point of [...eyes, ...lips]) expect(alphaAt(foundation, point)).toBe(0);
    // Chân mày ở ảnh này chỉ dày 7 px nên viền mềm chạm tới giữa
    for (const point of brows) expect(alphaAt(foundation, point)).toBeLessThan(0.15);
  });

  it('kem nền nhạt dần và hết hẳn trước khi ra ngoài khuôn mặt', () => {
    const { x, y } = face[234];
    const across = [2, 8, 14, 20].map((inside) => alphaAt(foundation, { x: x + inside, y }));
    expect(across).toEqual([...across].sort((a, b) => a - b));
    expect(alphaAt(foundation, { x: x - 2, y })).toBe(0);
    expect(alphaAt(foundation, { x: face[152].x, y: face[152].y + 2 })).toBe(0);
  });

  it('má hồng nằm ở hai má, không lên mũi, mắt và môi', () => {
    for (const [a, b] of [[117, 187], [346, 411]]) expect(alphaAt(blush, middle(a, b))).toBeGreaterThan(0.8);
    for (const point of [nose, ...eyes, ...lips]) expect(alphaAt(blush, point)).toBe(0);
  });

  it('phấn mắt đậm ở mí, nhạt dần lên trên, không chạm mắt và chân mày', () => {
    for (const [lid, brow, eye] of [[159, 52, eyes[0]], [386, 282, eyes[1]]] as const) {
      const toward = (share: number) =>
        alphaAt(eyeshadow, {
          x: Math.round(face[lid].x + (face[brow].x - face[lid].x) * share),
          y: Math.round(face[lid].y + (face[brow].y - face[lid].y) * share)
        });
      expect(toward(0.2)).toBeGreaterThan(0.8);
      expect(toward(0.55)).toBeLessThan(toward(0.2));
      expect(toward(0.7)).toBeLessThan(toward(0.55));
      expect(alphaAt(eyeshadow, eye)).toBe(0);
      expect(alphaAt(eyeshadow, { x: face[lid].x, y: face[lid].y + 1 })).toBe(0);
    }
    for (const point of brows) expect(alphaAt(eyeshadow, point)).toBe(0);
  });

  it('bỏ qua tóc mái và gọng kính, ở cả da sáng và da sẫm', () => {
    const hairline = face[10].y + 15;
    const frame = face[168].y;
    for (const [skinColor, hairColor] of [[SKIN, [60, 40, 30]], [[95, 62, 48], [22, 18, 17]]]) {
      const covered = masks(
        image(WIDTH, HEIGHT, (_, y) =>
          y < hairline ? hairColor : Math.abs(y - frame) < 4 ? [30, 60, 160] : skinColor
        )
      );
      expect(alphaAt(covered.foundation, { x: face[10].x, y: hairline - 5 })).toBeLessThan(0.05);
      expect(alphaAt(covered.foundation, { x: face[168].x, y: frame })).toBe(0);
      expect(alphaAt(covered.foundation, face[205])).toBeGreaterThan(0.95);
    }
  });

  it('giữ vùng da bóng và vùng da khuất sáng', () => {
    const uneven = masks(image(WIDTH, HEIGHT, (x) => SKIN.map((c) => Math.round(c * (x < 200 ? 0.8 : 1.15)))));
    for (const point of cheeks) expect(alphaAt(uneven.skin, point)).toBeGreaterThan(0.95);
  });

  it('má hồng đổi sắc da nhưng ít đổi độ sáng hơn lớp phủ đặc', () => {
    const { x, y } = middle(117, 187);
    const lightness = (body: number) => {
      const pixels = new Uint8ClampedArray(plain.data);
      applyPigment(pixels, WIDTH, blush, NEUTRAL, layer({ type: 'BLUSH', hexColor: '#A8404F' }), { ...BLUSH, body });
      const offset = (y * WIDTH + x) * 4;
      return rgbToOklab(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
    };
    const [before, after, opaque] = [rgbToOklab(SKIN[0], SKIN[1], SKIN[2]), lightness(BLUSH.body), lightness(1)];
    expect(after[1]).toBeGreaterThan(before[1] + 0.03);
    expect(before[0] - after[0]).toBeLessThan((before[0] - opaque[0]) * 0.5);
  });
});

describe('ánh sáng', () => {
  const landmarks: Point[] = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  const eye = (ids: number[], iris: number[], cx: number) => {
    ids.forEach((id, i) => {
      const t = (i / ids.length) * 2 * Math.PI;
      landmarks[id] = { x: cx + 30 * Math.cos(t), y: 50 + 12 * Math.sin(t) };
    });
    iris.forEach((id, i) => {
      landmarks[id] = { x: cx + 10 * Math.cos((i * Math.PI) / 2), y: 50 + 10 * Math.sin((i * Math.PI) / 2) };
    });
  };
  eye([33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], [469, 470, 471, 472], 50);
  eye([263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466], [474, 475, 476, 477], 150);
  const face = (skin: number[], sclera: number[]) =>
    image(200, 100, (x, y) =>
      [50, 150].some((cx) => ((x - cx) / 30) ** 2 + ((y - 50) / 12) ** 2 < 1) ? sclera : skin
    );

  it('không phụ thuộc màu da', () => {
    const sclera = [190, 188, 185];
    expect(estimateLighting(face([70, 45, 35], sclera), landmarks)).toEqual(
      estimateLighting(face([235, 205, 190], sclera), landmarks)
    );
  });

  it('đèn vàng làm màu son ấm hơn', () => {
    const { castB } = estimateLighting(face([200, 150, 110], [215, 180, 120]), landmarks);
    expect(castB).toBeGreaterThan(0.01);
  });

  it('nhận ra ảnh tối, và trả trung tính khi ảnh đủ sáng hoặc nhắm mắt', () => {
    expect(estimateLighting(face([100, 70, 60], [95, 94, 92]), landmarks).gain).toBeLessThan(0.85);
    const neutral = estimateLighting(face([100, 70, 60], [205, 187, 172]), landmarks);
    expect(neutral.gain).toBe(1);
    expect(Math.hypot(neutral.castA, neutral.castB)).toBeLessThan(0.005);
    const closed = landmarks.map(({ x }) => ({ x, y: 50 }));
    expect(estimateLighting(face([100, 70, 60], [95, 94, 92]), closed)).toEqual(NEUTRAL);
  });
});

describe('kiểm tra ảnh', () => {
  const WIDTH = 400;
  // Khuôn mặt giả: vùng 33, 263, 10, 17 chứa các sọc; cạnh mềm dần theo `softness`
  const photo = (softness: number, low: number, high: number) =>
    image(WIDTH, WIDTH, (x) => {
      const wave = Math.sin((x * 2 * Math.PI) / 24);
      const value = low + (high - low) * (0.5 + 0.5 * Math.max(-1, Math.min(1, wave / softness)));
      return [value, value, value];
    });
  const faceOf = (width: number): Point[] => {
    const left = (WIDTH - width) / 2;
    const points = Array.from({ length: 478 }, () => ({ x: 200, y: 200 }));
    points[33] = { x: left, y: 100 };
    points[263] = { x: left + width, y: 100 };
    points[10] = { x: 200, y: 50 };
    points[17] = { x: 200, y: 300 };
    return points;
  };
  const bright = photo(0.1, 60, 230);
  const face = faceOf(300);
  const rotation = (yaw: number, pitch: number) => {
    const [y, p] = [yaw, pitch].map((angle) => (angle * Math.PI) / 180);
    const matrix = new Array(16).fill(0);
    [matrix[8], matrix[9], matrix[10]] = [Math.sin(y) * Math.cos(p), -Math.sin(p), Math.cos(y) * Math.cos(p)];
    return matrix;
  };

  it('chấp nhận ảnh đạt yêu cầu', () => {
    expect(() => assertUsable(bright, [face], rotation(10, -10))).not.toThrow();
    const angles = headAngles(rotation(20, 15));
    expect(angles.yaw).toBeCloseTo(20);
    expect(angles.pitch).toBeCloseTo(15);
  });

  it('độ mờ không phụ thuộc độ tương phản của màu da', () => {
    expect(blurLevel(photo(0.1, 100, 130), face)).toBeCloseTo(blurLevel(photo(0.1, 20, 240), face), 1);
    expect(blurLevel(photo(0.1, 20, 240), face)).toBeLessThan(0.7);
  });

  it.each([
    ['FACE_NOT_FOUND', bright, [], undefined],
    ['MULTIPLE_FACES', bright, [face, face], undefined],
    ['FACE_TOO_SMALL', bright, [faceOf(80)], undefined],
    ['POSE_TOO_ANGLED', bright, [face], rotation(45, 0)],
    ['POSE_TOO_ANGLED', bright, [face], rotation(0, -40)],
    ['IMAGE_TOO_DARK', photo(0.1, 10, 25), [face], undefined],
    ['IMAGE_BLURRY', image(WIDTH, WIDTH, (x) => [x / 2, x / 2, x / 2]), [face], undefined]
  ])('từ chối với mã %s', (code, source, faces, matrix) => {
    expect(() => assertUsable(source, faces, matrix)).toThrow(expect.objectContaining({ code }));
  });
});
