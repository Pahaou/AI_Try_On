import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { FACE_FILE } from './fixtures';

const before = (page: Page) => page.getByRole('img', { name: 'Ảnh gốc' });
const after = (page: Page) => page.getByRole('img', { name: /^Ảnh sau khi thử màu/ });
const compare = (page: Page) => page.getByRole('slider', { name: 'So sánh trước và sau' });
const upload = (page: Page, file: Parameters<ReturnType<Page['locator']>['setInputFiles']>[0]) =>
  page.locator('input[type=file]').setInputFiles(file);

/** Số pixel khác nhau giữa ảnh trước và ảnh sau. */
const changedPixels = async (page: Page) => {
  const original = await before(page).elementHandle();
  return after(page).evaluate((canvas, other) => {
    const read = (c: HTMLCanvasElement) => new Uint32Array(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.buffer);
    const a = read(canvas as HTMLCanvasElement);
    const b = read(other as HTMLCanvasElement);
    return a.reduce((count, pixel, i) => count + (pixel === b[i] ? 0 : 1), 0);
  }, original);
};

const blankImage = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 600;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#ddd';
    context.fillRect(0, 0, 600, 600);
    return canvas.toDataURL('image/png').split(',')[1];
  });

/** Ghi lại mọi lỗi và mọi yêu cầu mạng có thân. */
function watch(page: Page) {
  const seen = { errors: [] as string[], bodies: [] as { url: string; method: string; body: unknown }[] };
  page.on('pageerror', (error) => seen.errors.push(error.message));
  page.on('request', (request) => {
    const body = request.postDataBuffer();
    if (request.method() !== 'GET' || body) {
      seen.bodies.push({ url: new URL(request.url()).pathname, method: request.method(), body: JSON.parse(String(body)) });
    }
  });
  return seen;
}

test('thử son từ ảnh tải lên, không gửi ảnh ra khỏi trình duyệt', async ({ page }) => {
  const seen = watch(page);
  await page.goto('/try-on');
  await expect(page.getByRole('button', { name: 'Tải ảnh về' })).toBeDisabled();

  const finished = page.waitForResponse((r) => r.request().method() === 'PATCH');
  await upload(page, FACE_FILE);
  await expect(compare(page)).toHaveValue('50');
  expect((await finished).status()).toBe(204);
  const total = await before(page).evaluate((c: HTMLCanvasElement) => c.width * c.height);
  const changed = await changedPixels(page);
  expect(changed).toBeGreaterThan(1000);
  expect(changed).toBeLessThan(total * 0.05);

  // Đổi màu thì ảnh đổi theo, và màu mới được ghi nhận sau một giây
  const image = () => after(page).evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const first = await image();
  const secondFinished = page.waitForResponse((r) => r.request().method() === 'PATCH');
  const secondShade = page.getByRole('radio').nth(1);
  const name = await secondShade.evaluate((input: HTMLInputElement) => input.labels![0].textContent!.trim());
  await page.getByText(name, { exact: true }).click();
  await expect(secondShade).toBeChecked();
  await expect(page).toHaveURL(/\?shade=[0-9a-f-]{36}$/);
  await expect.poll(image).not.toBe(first);
  expect((await secondFinished).status()).toBe(204);

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải ảnh về' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^thu-son-[a-z0-9-]+\.jpg$/);
  expect((await readFile(await download.path())).subarray(0, 2).toString('hex')).toBe('ffd8');

  // Độ đậm 0 phải trả lại đúng ảnh gốc
  await page.getByRole('slider', { name: /Độ đậm/ }).fill('0');
  await expect.poll(() => changedPixels(page)).toBe(0);

  const id = expect.stringMatching(/^[0-9a-f-]{36}$/);
  const session = `/api/v1/tryon/sessions`;
  const finishUrl = expect.stringMatching(/^\/api\/v1\/tryon\/sessions\/[0-9a-f-]{36}$/);
  expect(seen.bodies).toEqual([
    { url: session, method: 'POST', body: { shadeId: id } },
    { url: finishUrl, method: 'PATCH', body: { status: 'SUCCEEDED', durationMs: expect.any(Number), metadata: { source: 'UPLOAD' } } },
    { url: session, method: 'POST', body: { shadeId: id } },
    { url: finishUrl, method: 'PATCH', body: { status: 'SUCCEEDED', metadata: { source: 'UPLOAD' } } }
  ]);
  expect(seen.errors).toEqual([]);
});

test('báo lỗi rõ ràng và không hiện kết quả khi ảnh không dùng được', async ({ page }) => {
  const seen = watch(page);
  await page.goto('/try-on');

  await upload(page, { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') });
  await expect(page.getByRole('alert')).toContainText('Không đọc được tệp này');
  await upload(page, { name: 'hong.png', mimeType: 'image/png', buffer: Buffer.from('a') });
  await expect(page.getByRole('alert')).toContainText('Không đọc được tệp này');
  await upload(page, { name: 'to.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(page.getByRole('alert')).toContainText('10 MB');

  await upload(page, { name: 'trong.png', mimeType: 'image/png', buffer: Buffer.from(await blankImage(page), 'base64') });
  await expect(page.getByRole('alert')).toContainText('Không tìm thấy khuôn mặt');
  await expect(after(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tải ảnh về' })).toBeDisabled();
  await expect
    .poll(() => seen.bodies.at(-1)?.body)
    .toEqual({ status: 'FAILED', errorCode: 'FACE_NOT_FOUND', metadata: { source: 'UPLOAD' } });

  // Sau lỗi vẫn thử tiếp được
  await upload(page, FACE_FILE);
  await expect(compare(page)).toBeVisible();
});

test('mất mạng khi tải model thì báo lỗi và thử lại được', async ({ page }) => {
  await page.goto('/try-on');
  await page.route('**/mediapipe/**', (route) => route.abort());
  await upload(page, FACE_FILE);
  await expect(page.getByRole('alert')).toContainText('Chưa tải được bộ nhận diện');
  await page.unroute('**/mediapipe/**');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(compare(page)).toBeVisible();
});

test.describe('camera', () => {
  test.describe('được cấp quyền', () => {
    test.use({ permissions: ['camera'] });

    test('chụp, thử son và tắt camera', async ({ page }) => {
      const seen = watch(page);
      await page.addInitScript(() => {
        const open = MediaDevices.prototype.getUserMedia;
        const tracks: MediaStreamTrack[] = [];
        Object.assign(window, { liveTracks: () => tracks.filter((track) => track.readyState === 'live').length });
        MediaDevices.prototype.getUserMedia = async function (constraints) {
          const stream = await open.call(this, constraints);
          tracks.push(...stream.getTracks());
          return stream;
        };
      });
      const liveTracks = () => page.evaluate(() => (window as unknown as { liveTracks(): number }).liveTracks());

      await page.goto('/try-on');
      expect(await liveTracks()).toBe(0);
      await page.getByRole('button', { name: 'Dùng camera' }).click();
      await expect(page.getByRole('button', { name: 'Chụp ảnh' })).toBeEnabled();
      expect(await liveTracks()).toBe(1);
      await page.getByRole('button', { name: 'Tắt camera' }).click();
      await expect.poll(liveTracks).toBe(0);

      await page.getByRole('button', { name: 'Dùng camera' }).click();
      await page.getByRole('button', { name: 'Chụp ảnh' }).click();
      await expect(compare(page)).toBeVisible();
      expect(await changedPixels(page)).toBeGreaterThan(200);
      await expect.poll(liveTracks).toBe(0);
      await expect
        .poll(() => seen.bodies.at(-1)?.body)
        .toMatchObject({ status: 'SUCCEEDED', metadata: { source: 'CAMERA' } });
      expect(seen.bodies).toHaveLength(2);
      expect(seen.errors).toEqual([]);
    });
  });

  test('bị từ chối quyền thì hướng dẫn và vẫn tải ảnh lên được', async ({ page }) => {
    await page.goto('/try-on');
    await page.getByRole('button', { name: 'Dùng camera' }).click();
    await expect(page.getByRole('alert')).toContainText('Chưa được phép dùng camera');
    await upload(page, FACE_FILE);
    await expect(compare(page)).toBeVisible();
  });
});

test('danh sách son: lỗi, thử lại và trống', async ({ page }) => {
  await page.route('**/api/v1/products*', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto('/try-on');
  await expect(page.getByRole('alert')).toContainText('Chưa tải được danh sách son');
  await page.unroute('**/api/v1/products*');
  await page.route('**/api/v1/products*', (route) => route.fulfill({ json: { items: [] } }));
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByText('Hiện chưa có màu son nào hỗ trợ thử ảo.')).toBeVisible();
});

test('dùng được hoàn toàn bằng bàn phím', async ({ page }) => {
  await page.goto('/try-on');
  await upload(page, FACE_FILE);
  await expect(compare(page)).toBeVisible();

  const focused: string[] = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    focused.push(await page.evaluate(() => {
      const element = document.activeElement as HTMLInputElement;
      return element.type || element.tagName;
    }));
  }
  expect(focused).toEqual(['range', 'file', 'button', 'select-one', 'radio', 'range']);

  await compare(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(compare(page)).toHaveValue('51');
  await page.getByRole('radio', { checked: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio').nth(1)).toBeChecked();
});

for (const width of [320, 375, 768, 1280]) {
  test(`không tràn ngang ở ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/try-on');
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await expect(page.getByRole('button', { name: 'Dùng camera' })).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.screenshot({ path: info.outputPath('start.png'), fullPage: true });

    await upload(page, FACE_FILE);
    await expect(compare(page)).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.screenshot({ path: info.outputPath('ready.png'), fullPage: true });

    const small = await page.locator('main button:visible, select:visible, input[type=range]:visible, label.button').evaluateAll((all) =>
      all.filter((element) => element.getBoundingClientRect().height < 44).map((element) => element.outerHTML)
    );
    expect(small).toEqual([]);
  });
}
