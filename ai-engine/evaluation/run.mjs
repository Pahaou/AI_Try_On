// Đo chất lượng trên evaluation/data (xem docs/ai-engine.md). Kết quả ghi vào evaluation/data/report.
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const report = `${root}/data/report`;
const server = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  publicDir: fileURLToPath(new URL('../../frontend/public', import.meta.url)),
  server: { port: 5198, strictPort: true, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } }
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome' });

try {
  await mkdir(report, { recursive: true });
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.goto('http://localhost:5198/');
  await page.waitForFunction(() => 'evaluation' in window);

  const run = async (kind, names) => {
    const rows = [];
    for (const name of names) rows.push(await page.evaluate(([k, n]) => window.evaluation[k](n), [kind, name]));
    return rows;
  };
  const names = (await readdir(`${root}/data/synthetic`)).filter((file) => /^\d+\.png$/.test(file)).map((file) => file.slice(0, -4));
  const photos = await readdir(`${root}/data/nasa`);
  const synthetic = await run('synthetic', names);
  const nasa = await run('photo', photos);
  await writeFile(`${report}/report.json`, JSON.stringify({ synthetic, nasa }, null, 1));

  const measured = synthetic.filter((row) => row.iou !== undefined);
  const at = (rows, key, q) => {
    const sorted = rows.map((row) => row[key]).filter((value) => value !== undefined).sort((a, b) => a - b);
    return sorted.length ? +sorted[Math.floor((sorted.length - 1) * q)].toFixed(3) : null;
  };
  const times = [...measured, ...nasa].filter((row) => row.milliseconds);
  console.log(`Thời gian mỗi ảnh: p50 ${at(times, 'milliseconds', 0.5)} ms, p95 ${at(times, 'milliseconds', 0.95)} ms`);
  const errors = {};
  for (const { error } of synthetic) if (error) errors[error] = (errors[error] ?? 0) + 1;
  console.log(`Face Synthetics: đo ${measured.length}/${synthetic.length}, từ chối`, errors);
  const groups = { 'tất cả': measured };
  const byTone = [...measured].sort((a, b) => a.skinLightness - b.skinLightness);
  const third = Math.ceil(byTone.length / 3);
  ['da tối nhất', 'da giữa', 'da sáng nhất'].forEach((label, i) => (groups[label] = byTone.slice(i * third, (i + 1) * third)));
  console.table(
    Object.fromEntries(
      Object.entries(groups).map(([label, rows]) => [
        label,
        {
          n: rows.length,
          'IoU p50': at(rows, 'iou', 0.5),
          'IoU p10': at(rows, 'iou', 0.1),
          precision: at(rows, 'precision', 0.5),
          recall: at(rows, 'recall', 0.5),
          'lem miệng p90': at(rows, 'mouthLeak', 0.9),
          'texture p10': at(rows, 'texture', 0.1),
          'ngoài mask': Math.max(...rows.map((row) => row.outsideChanges))
        }
      ])
    )
  );
  console.table(nasa.map(({ name, error, texture, outsideChanges, lighting, milliseconds }) => ({
    name: name.slice(0, 22), error, texture: texture?.toFixed(3), outsideChanges, gain: lighting?.gain.toFixed(2),
    castA: lighting?.castA.toFixed(3), castB: lighting?.castB.toFixed(3), ms: milliseconds?.toFixed(0)
  })));

  const types = ['BLUSH', 'EYESHADOW', 'FOUNDATION'];
  const groupsOf = ['eyes', 'brows', 'mouth', 'hair', 'objects', 'background', 'total'];
  const flat = (type) => measured.map((row) => ({ ...row.coverage[type], ...row.others[type] }));
  console.log('Phần mask rơi ra ngoài da, theo nhóm nhãn (p50 / p90)');
  console.table(
    Object.fromEntries(
      types.map((type) => [
        type,
        {
          ...Object.fromEntries(groupsOf.map((key) => [key, `${at(flat(type), key, 0.5)} / ${at(flat(type), key, 0.9)}`])),
          'phủ da p50': at(flat(type), 'skinCovered', 0.5),
          'phủ da p10': at(flat(type), 'skinCovered', 0.1),
          'texture NASA thấp nhất': at(nasa.filter((row) => row.others).map((row) => row.others[type]), 'texture', 0),
          'ngoài mask': Math.max(...flat(type).map((row) => row.outsideChanges)),
          'tô ảnh lớn p95 ms': at(nasa.filter((row) => row.others).map((row) => row.others[type]), 'milliseconds', 0.95)
        }
      ])
    )
  );

  const layer = (hexColor, finish) => ({ type: 'LIPSTICK', hexColor, finish, coverage: 0.85, intensity: 0.8 });
  const layers = [layer('#A84F58', 'MATTE'), layer('#B87869', 'MATTE'), layer('#783E52', 'MATTE'), layer('#B3122B', 'GLOSS')];
  const sheet = async (file, urls, zoom, cell, shades = layers) => {
    await page.evaluate((args) => window.evaluation.sheet(...args), [urls, shades, zoom, cell]);
    await page.locator('canvas').screenshot({ path: `${report}/${file}.png` });
  };
  const photoUrls = photos.map((name) => `/data/nasa/${name}`);
  for (const [i, start] of [0, 4, 8].entries()) {
    await sheet(`nasa-lips-${i + 1}`, photoUrls.slice(start, start + 4), 1.4, 300);
    await sheet(`nasa-face-${i + 1}`, photoUrls.slice(start, start + 4), 4, 300);
  }
  // Màu và độ che phủ lấy theo sản phẩm mẫu trong prisma/sample-catalog.ts
  const others = {
    blush: { type: 'BLUSH', finish: 'SATIN', coverage: 0.45, colors: ['#E39A86', '#D98A93', '#B4646F'] },
    eyeshadow: { type: 'EYESHADOW', finish: 'SHIMMER', coverage: 0.6, colors: ['#C99A8B', '#9C6246', '#5B4038'] },
    foundation: { type: 'FOUNDATION', finish: 'SATIN', coverage: 0.55, colors: ['#EBCDB4', '#D9B393', '#BF9069', '#8F6141'] }
  };
  const syntheticUrls = measured.slice(0, 5).map(({ name }) => `/data/synthetic/${name}.png`);
  for (const [name, { colors, ...base }] of Object.entries(others)) {
    const shades = colors.map((hexColor) => ({ ...base, hexColor, intensity: 1 }));
    for (const [i, start] of [0, 4, 8].entries()) await sheet(`${name}-nasa-${i + 1}`, photoUrls.slice(start, start + 4), 1.2, 440, shades);
    await sheet(`${name}-synthetic`, syntheticUrls, 1.2, 300, shades);
    const spilled = [...measured].sort((a, b) => b.coverage[base.type].total - a.coverage[base.type].total).slice(0, 6);
    console.log(`${name} lem nhiều nhất:`, spilled.map((row) => `${row.name} ${row.coverage[base.type].total.toFixed(2)}`).join(', '));
    await sheet(`${name}-worst`, spilled.map((row) => `/data/synthetic/${row.name}.png`), 1.2, 300, shades);
  }
  const picked = process.argv.slice(2);
  if (picked.length) await sheet('picked', picked.map((name) => `/data/synthetic/${name}.png`), 2.2, 260);
  const worst = [...measured].sort((a, b) => a.iou - b.iou).slice(0, 6);
  console.log('IoU thấp nhất:', worst.map(({ name, iou, lipPixels }) => `${name} ${iou.toFixed(2)} (${lipPixels}px)`).join(', '));
  await sheet('synthetic-worst', worst.map(({ name }) => `/data/synthetic/${name}.png`), 2.2, 220);
} finally {
  await browser.close();
  await server.close();
}
