// Chạy trong Chrome, được điều khiển bởi run.mjs.
import { createTryOnEngine } from '../index';
import type { Analysis, MakeupLayer, MakeupType, Mask } from '../types';
import { median } from '../utils/median';
import { rgbToOklab } from '../utils/oklab';

// Lớp trong ảnh nhãn của Face Synthetics
const MOUTH_INTERIOR = 9;
const IGNORE = 255;
const isLip = (label: number) => label === 10 || label === 11;
const isSkin = (label: number) => label === 1 || label === 2;

/** Nhóm nhãn mà má hồng, phấn mắt và kem nền không được lem lên */
const FORBIDDEN: Record<string, number[]> = {
  eyes: [3, 4],
  brows: [5, 6],
  mouth: [9, 10, 11],
  hair: [13, 14],
  objects: [15, 16, 17, 18],
  background: [0]
};
const OTHER_TYPES = ['BLUSH', 'EYESHADOW', 'FOUNDATION'] as const;

const LAYER: MakeupLayer = { type: 'LIPSTICK', hexColor: '#A84F58', finish: 'SATIN', coverage: 1, intensity: 1 };

const engine = await createTryOnEngine('/mediapipe');

const loadBitmap = async (url: string) => createImageBitmap(await (await fetch(url)).blob());

function pixelsOf(source: ImageBitmap) {
  const canvas = new OffscreenCanvas(source.width, source.height);
  const context = canvas.getContext('2d')!;
  context.drawImage(source, 0, 0);
  return context.getImageData(0, 0, source.width, source.height);
}

const alphaAt = (mask: Mask, x: number, y: number) =>
  x < mask.x || y < mask.y || x >= mask.x + mask.width || y >= mask.y + mask.height
    ? 0
    : mask.alpha[(y - mask.y) * mask.width + x - mask.x];

const lightness = ({ data, width }: ImageData, x: number, y: number) => {
  const i = (y * width + x) * 4;
  return rgbToOklab(data[i], data[i + 1], data[i + 2])[0];
};

/** Tương quan chi tiết sáng tối (pixel trừ trung bình 5x5 lân cận) trước và sau khi tô, cùng biên độ chi tiết gốc. */
function textureCorrelation(before: ImageData, after: ImageData, mask: Mask) {
  const pairs: [number, number][] = [];
  const detail = (image: ImageData, x: number, y: number) => {
    let sum = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) sum += lightness(image, x + dx, y + dy);
    return lightness(image, x, y) - sum / 25;
  };
  // Chỉ lấy cửa sổ nằm trọn trong vùng tô, vì tương phản ở mép đương nhiên đổi khi tô màu
  const inside = (x: number, y: number) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (alphaAt(mask, x + dx, y + dy) < 0.99) return false;
    return true;
  };
  for (let y = mask.y; y < mask.y + mask.height; y++) {
    for (let x = mask.x; x < mask.x + mask.width; x++) {
      if (inside(x, y)) pairs.push([detail(before, x, y), detail(after, x, y)]);
    }
  }
  if (pairs.length < 50) return {};
  const mean = (index: 0 | 1) => pairs.reduce((sum, pair) => sum + pair[index], 0) / pairs.length;
  const [meanA, meanB] = [mean(0), mean(1)];
  let [ab, aa, bb] = [0, 0, 0];
  for (const [a, b] of pairs) {
    ab += (a - meanA) * (b - meanB);
    aa += (a - meanA) ** 2;
    bb += (b - meanB) ** 2;
  }
  return { texture: ab / Math.sqrt(aa * bb), detail: Math.sqrt(aa / pairs.length) };
}

async function analyze(url: string) {
  const bitmap = await loadBitmap(url);
  const start = performance.now();
  try {
    const analysis = await engine.analyze(bitmap);
    const output = engine.render(analysis, LAYER);
    return { analysis, output, milliseconds: performance.now() - start };
  } catch (error) {
    return { error: (error as { code?: string }).code ?? String(error) };
  }
}

function outsideChanges({ image, masks }: Analysis, output: ImageData, type: MakeupType = 'LIPSTICK') {
  let changed = 0;
  for (let i = 0; i < image.width * image.height; i++) {
    if (alphaAt(masks[type], i % image.width, Math.floor(i / image.width)) > 0) continue;
    if ([0, 1, 2, 3].some((channel) => image.data[i * 4 + channel] !== output.data[i * 4 + channel])) changed++;
  }
  return changed;
}

/** Phần mask rơi vào từng nhóm nhãn cấm, và phần da mặt (nhãn da và mũi) được phủ. */
function coverage(mask: Mask, labels: ImageData) {
  const weights = new Float64Array(256);
  const counts = new Float64Array(256);
  for (let i = 0; i < labels.width * labels.height; i++) {
    const label = labels.data[i * 4];
    weights[label] += alphaAt(mask, i % labels.width, Math.floor(i / labels.width));
    counts[label]++;
  }
  const total = weights.reduce((sum, value) => sum + value, 0) - weights[IGNORE];
  const spill = Object.fromEntries(
    Object.entries(FORBIDDEN).map(([group, ids]) => [group, ids.reduce((sum, id) => sum + weights[id], 0) / total])
  );
  return {
    ...spill,
    total: Object.values(spill).reduce((sum, value) => sum + value, 0),
    skinCovered: (weights[1] + weights[2]) / (counts[1] + counts[2])
  };
}

function renderOthers(analysis: Analysis) {
  return Object.fromEntries(
    OTHER_TYPES.map((type) => {
      const start = performance.now();
      const output = engine.render(analysis, { ...LAYER, type });
      const milliseconds = performance.now() - start;
      return [type, { milliseconds, outsideChanges: outsideChanges(analysis, output, type), ...textureCorrelation(analysis.image, output, analysis.masks[type]) }];
    })
  );
}

async function synthetic(name: string) {
  const labels = pixelsOf(await loadBitmap(`/data/synthetic/${name}_seg.png`));
  const labelAt = (index: number) => labels.data[index * 4];
  let lipPixels = 0;
  for (let i = 0; i < labels.width * labels.height; i++) lipPixels += +isLip(labelAt(i));

  const result = await analyze(`/data/synthetic/${name}.png`);
  if (!('analysis' in result) || !result.analysis) return { name, lipPixels, error: result.error };
  const { analysis, output, milliseconds } = result;

  let [both, either, inMouth, painted] = [0, 0, 0, 0];
  const skin: number[] = [];
  for (let i = 0; i < labels.width * labels.height; i++) {
    const label = labelAt(i);
    const x = i % labels.width;
    const y = Math.floor(i / labels.width);
    if (isSkin(label)) skin.push(lightness(analysis.image, x, y));
    if (label === IGNORE) continue;
    const inside = alphaAt(analysis.masks.LIPSTICK, x, y) > 0.5;
    both += +(inside && isLip(label));
    either += +(inside || isLip(label));
    painted += +inside;
    inMouth += +(inside && label === MOUTH_INTERIOR);
  }
  return {
    name,
    lipPixels,
    iou: both / either,
    precision: both / painted,
    recall: both / lipPixels,
    mouthLeak: inMouth / painted,
    skinLightness: median(skin),
    ...textureCorrelation(analysis.image, output, analysis.masks.LIPSTICK),
    outsideChanges: outsideChanges(analysis, output),
    gain: analysis.lighting.gain,
    coverage: Object.fromEntries(OTHER_TYPES.map((type) => [type, coverage(analysis.masks[type], labels)])),
    others: renderOthers(analysis),
    milliseconds
  };
}

async function photo(name: string) {
  const result = await analyze(`/data/nasa/${name}`);
  if (!('analysis' in result) || !result.analysis) return { name, error: result.error };
  const { analysis, output, milliseconds } = result;
  return {
    name,
    ...textureCorrelation(analysis.image, output, analysis.masks.LIPSTICK),
    outsideChanges: outsideChanges(analysis, output),
    lighting: analysis.lighting,
    others: renderOthers(analysis),
    milliseconds
  };
}

/** Ảnh ghép để xem bằng mắt: mỗi hàng gồm ảnh gốc rồi từng màu, cắt quanh vùng tô của màu đầu tiên. */
async function sheet(urls: string[], layers: MakeupLayer[], zoom: number, cell: number) {
  const canvas = document.createElement('canvas');
  canvas.width = cell * (layers.length + 1);
  canvas.height = cell * urls.length;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  for (const [row, url] of urls.entries()) {
    const bitmap = await loadBitmap(url);
    let analysis: Analysis;
    try {
      analysis = await engine.analyze(bitmap);
    } catch (error) {
      context.drawImage(bitmap, 0, row * cell, cell, cell);
      context.fillText(String((error as { code?: string }).code), cell + 10, row * cell + 20);
      continue;
    }
    const { image, masks } = analysis;
    const area = masks[layers[0].type];
    const size = Math.max(area.width, area.height) * zoom;
    const left = area.x + area.width / 2 - size / 2;
    // Cắt rộng quanh môi thì dời lên để thấy cả mặt
    const top = area.y + area.height / 2 - size * (zoom > 2 ? 0.7 : 0.5);
    for (const [column, output] of [image, ...layers.map((layer) => engine.render(analysis, layer))].entries()) {
      const frame = new OffscreenCanvas(image.width, image.height);
      frame.getContext('2d')!.putImageData(output, 0, 0);
      context.drawImage(frame, left, top, size, size, column * cell, row * cell, cell, cell);
    }
  }
  document.body.replaceChildren(canvas);
}

Object.assign(window, { evaluation: { synthetic, photo, sheet } });
