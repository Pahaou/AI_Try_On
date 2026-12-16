import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { FACE_FILE } from './fixtures';

const before = (page: Page) => page.getByRole('img', { name: 'Ảnh gốc' });
const after = (page: Page) => page.getByRole('img', { name: /^Ảnh sau khi thử màu/ });
const compare = (page: Page) => page.getByRole('slider', { name: 'So sánh trước và sau' });
const shades = (page: Page) => page.getByRole('group', { name: /^Màu:/ }).getByRole('radio');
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

/** Ghi lại mọi lỗi và mọi yêu cầu mạng có gửi dữ liệu. */
function watch(page: Page) {
  const seen = { errors: [] as string[], bodies: [] as { url: string; method: string; body: unknown }[] };
  page.on('pageerror', (error) => seen.errors.push(error.message));
  page.on('request', (request) => {
    const body = request.postDataBuffer();
    if (body) {
      seen.bodies.push({ url: new URL(request.url()).pathname, method: request.method(), body: JSON.parse(String(body)) });
    }
  });
  return seen;
}

test('thử màu từ ảnh tải lên, không gửi ảnh ra khỏi trình duyệt', async ({ page }) => {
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
  const secondShade = shades(page).nth(1);
  const name = await secondShade.evaluate((input: HTMLInputElement) => input.labels![0].textContent!.trim());
  await page.getByText(name, { exact: true }).click();
  await expect(secondShade).toBeChecked();
  await expect(page).toHaveURL(/\?shade=[0-9a-f-]{36}$/);
  await expect.poll(image).not.toBe(first);
  expect((await secondFinished).status()).toBe(204);

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải ảnh về' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^thu-mau-[a-z0-9-]+\.jpg$/);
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

test('đổi loại trang điểm trên cùng một ảnh, mỗi loại tô đúng vùng', async ({ page }) => {
  const seen = watch(page);
  await page.goto('/try-on');
  await upload(page, FACE_FILE);
  await expect(compare(page)).toBeVisible();

  // Vùng thay đổi, tính theo tỷ lệ chiều cao ảnh. Trên ảnh vẽ: khóe mắt ở 0,45, miệng ở 0,67.
  const changedRange = async () => {
    const original = await before(page).elementHandle();
    return after(page).evaluate((canvas, other) => {
      const { width, height } = canvas as HTMLCanvasElement;
      const read = (c: HTMLCanvasElement) => new Uint32Array(c.getContext('2d')!.getImageData(0, 0, width, height).data.buffer);
      const [a, b] = [read(canvas as HTMLCanvasElement), read(other as HTMLCanvasElement)];
      const rows = a.reduce<number[]>((found, pixel, i) => (pixel === b[i] ? found : [...found.slice(0, 1), Math.floor(i / width)]), []);
      return [rows[0] / height, rows[1] / height];
    }, original);
  };
  const regions = {
    'Má hồng': [0.45, 0.65],
    'Phấn mắt': [0.36, 0.46],
    'Kem nền': [0.15, 0.8],
    Son: [0.6, 0.75]
  } as const;
  for (const [type, [top, bottom]] of Object.entries(regions)) {
    await page.getByRole('group', { name: 'Loại trang điểm' }).getByText(type, { exact: true }).click();
    await expect(page.getByRole('radio', { name: type, exact: true })).toBeChecked();
    await expect(async () => {
      const [first, last] = await changedRange();
      expect(first, type).toBeGreaterThan(top);
      expect(last, type).toBeLessThan(bottom);
    }).toPass({ timeout: 10_000 });
    await expect(page.getByText('hãy thử trực tiếp trên da')).toBeVisible({ visible: type === 'Kem nền' });
  }
  // Đổi loại không phải phân tích lại ảnh
  expect(seen.bodies.filter(({ body }) => (body as { durationMs?: number }).durationMs !== undefined)).toHaveLength(1);
  expect(seen.errors).toEqual([]);

  // Mở thẳng từ một màu kem nền
  await page.goto('/products/kem-nen-lua-mong-nhe');
  await page.getByRole('main').getByRole('link', { name: /^Thử màu/ }).click();
  await expect(page.getByRole('radio', { name: 'Kem nền', exact: true })).toBeChecked();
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

test('danh sách sản phẩm: lỗi, thử lại và trống', async ({ page }) => {
  await page.route('**/api/v1/products*', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto('/try-on');
  await expect(page.getByRole('alert')).toContainText('Chưa tải được danh sách sản phẩm');
  await page.unroute('**/api/v1/products*');
  await page.route('**/api/v1/products*', (route) => route.fulfill({ json: { items: [] } }));
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByText('Hiện chưa có sản phẩm nào hỗ trợ thử ảo.')).toBeVisible();
});

test('dùng được hoàn toàn bằng bàn phím', async ({ page }) => {
  await page.goto('/try-on');
  await upload(page, FACE_FILE);
  await expect(compare(page)).toBeVisible();

  const focused: string[] = [];
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press('Tab');
    focused.push(await page.evaluate(() => {
      const element = document.activeElement as HTMLInputElement;
      return element.type || element.tagName;
    }));
  }
  expect(focused).toEqual(['range', 'file', 'button', 'radio', 'select-one', 'radio', 'range']);

  await compare(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(compare(page)).toHaveValue('51');
  await shades(page).first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(shades(page).nth(1)).toBeChecked();
  await page.getByRole('radio', { name: 'Son', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Má hồng', exact: true })).toBeChecked();
  await expect(shades(page)).toHaveCount(3);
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
