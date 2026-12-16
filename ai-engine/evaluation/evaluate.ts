// Chạy trong Chrome, được điều khiển bởi run.mjs.
import { createTryOnEngine } from '../index';
import type { Analysis, LipstickLayer, Mask } from '../types';
import { median } from '../utils/median';
import { rgbToOklab } from '../utils/oklab';

// Lớp trong ảnh nhãn của Face Synthetics
const MOUTH_INTERIOR = 9;
const IGNORE = 255;
const isLip = (label: number) => label === 10 || label === 11;
const isSkin = (label: number) => label === 1 || label === 2;

const LAYER: LipstickLayer = { type: 'LIPSTICK', hexColor: '#A84F58', finish: 'SATIN', coverage: 1, intensity: 1 };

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
  // Chỉ lấy cửa sổ nằm trọn trong môi, vì tương phản ở mép môi đương nhiên đổi khi tô màu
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

function outsideChanges({ image, lips }: Analysis, output: ImageData) {
  let changed = 0;
  for (let i = 0; i < image.width * image.height; i++) {
    if (alphaAt(lips, i % image.width, Math.floor(i / image.width)) > 0) continue;
    if ([0, 1, 2, 3].some((channel) => image.data[i * 4 + channel] !== output.data[i * 4 + channel])) changed++;
  }
  return changed;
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
    const inside = alphaAt(analysis.lips, x, y) > 0.5;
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
    ...textureCorrelation(analysis.image, output, analysis.lips),
    outsideChanges: outsideChanges(analysis, output),
    gain: analysis.lighting.gain,
    milliseconds
  };
}

async function photo(name: string) {
  const result = await analyze(`/data/nasa/${name}`);
  if (!('analysis' in result) || !result.analysis) return { name, error: result.error };
  const { analysis, output, milliseconds } = result;
  return {
    name,
    ...textureCorrelation(analysis.image, output, analysis.lips),
    outsideChanges: outsideChanges(analysis, output),
    lighting: analysis.lighting,
    milliseconds
  };
}

/** Ảnh ghép để xem bằng mắt: mỗi hàng gồm ảnh gốc rồi từng lớp son, cắt quanh môi hoặc lấy cả mặt. */
async function sheet(urls: string[], layers: LipstickLayer[], zoom: number, cell: number) {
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
    const { lips, image } = analysis;
    const size = lips.width * zoom;
    const left = lips.x + lips.width / 2 - size / 2;
    const top = lips.y + lips.height / 2 - size * (zoom > 2 ? 0.7 : 0.5);
    for (const [column, output] of [image, ...layers.map((layer) => engine.render(analysis, layer))].entries()) {
      const frame = new OffscreenCanvas(image.width, image.height);
      frame.getContext('2d')!.putImageData(output, 0, 0);
      context.drawImage(frame, left, top, size, size, column * cell, row * cell, cell, cell);
    }
  }
  document.body.replaceChildren(canvas);
}

Object.assign(window, { evaluation: { synthetic, photo, sheet } });
