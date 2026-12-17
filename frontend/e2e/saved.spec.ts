import { expect, test, type Browser, type Page } from '@playwright/test';
import { ADMIN, FACE_FILE, showPublicImages } from './fixtures';

const unique = () => crypto.randomUUID().slice(0, 8);
const saveButton = (page: Page) => page.getByRole('button', { name: 'Lưu vào tài khoản' });
const savedImages = (page: Page) => page.getByRole('region', { name: 'Ảnh đã lưu' }).getByRole('listitem');

async function signIn(browser: Browser, admin = false) {
  const context = await browser.newContext();
  await showPublicImages(context);
  const account = admin ? ADMIN : { email: `${crypto.randomUUID()}@e2e.test`, password: 'mat-khau-dai', name: 'Lan Anh' };
  const response = await context.request.post(`/api/v1/auth/${admin ? 'login' : 'register'}`, { data: account });
  expect(response.ok()).toBe(true);
  return context.newPage();
}
async function tryPhoto(page: Page) {
  await page.goto('/try-on');
  await page.locator('input[type=file]').setInputFiles(FACE_FILE);
  await expect(page.getByRole('slider', { name: 'So sánh trước và sau' })).toBeVisible();
}
async function save(page: Page, withInput = false) {
  await saveButton(page).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tôi đồng ý lưu ảnh đã thử màu').check();
  if (withInput) await dialog.getByLabel(/Lưu thêm ảnh gốc/).check();
  await dialog.getByRole('button', { name: 'Lưu ảnh' }).click();
  return dialog;
}
const isLoaded = (page: Page, name: string | RegExp) =>
  expect.poll(() => page.getByRole('img', { name }).first().evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(100);

test('lưu khi đồng ý, chia sẻ lên Cộng đồng, xóa lịch sử mà bài vẫn còn', async ({ browser }) => {
  const page = await signIn(browser);
  const images: string[] = [];
  page.on('request', (request) => {
    if (request.headers()['content-type']?.startsWith('image/')) images.push(new URL(request.url()).pathname.replace(/[0-9a-f-]{36}/, 'ID'));
  });
  await page.goto('/try-on');
  await expect(saveButton(page)).toBeDisabled();
  await tryPhoto(page);

  // Chưa đánh dấu đồng ý thì không gửi gì
  await saveButton(page).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Lưu ảnh' }).click();
  await expect(page.getByRole('dialog').getByLabel('Tôi đồng ý lưu ảnh đã thử màu')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(saveButton(page)).toBeFocused();
  expect(images).toEqual([]);

  const dialog = await save(page, true);
  await expect(dialog.getByRole('status')).toContainText('Đã lưu ảnh.');
  expect(images).toEqual(['/api/v1/tryon/sessions/ID/results', '/api/v1/tryon/sessions/ID/input']);
  await dialog.getByRole('link', { name: 'Xem ảnh đã lưu' }).click();
  await expect(savedImages(page)).toHaveCount(1);
  await isLoaded(page, 'Ảnh gốc');
  await isLoaded(page, /^Ảnh đã thử màu/);
  await expect(page.getByRole('region', { name: 'Lịch sử thử' }).getByRole('listitem')).toContainText('1 ảnh đã lưu');

  const title = `Màu hôm nay ${unique()}`;
  await page.getByRole('button', { name: /^Chia sẻ ảnh/ }).click();
  await page.getByLabel('Tiêu đề').fill(title);
  await page.getByLabel('Nội dung').fill('Màu này hợp đi làm.');
  await page.getByLabel(/Tôi đồng ý đăng công khai/).check();
  await page.getByRole('button', { name: 'Gửi bài' }).click();
  await page.getByRole('link', { name: 'Xem bài của bạn' }).click();
  await isLoaded(page, 'Ảnh thử màu của Lan Anh');
  const postUrl = page.url();

  const admin = await signIn(browser, true);
  await admin.goto('/admin/community');
  const row = admin.getByRole('listitem').filter({ hasText: title });
  await expect(row.getByRole('img', { name: 'Ảnh thử màu của Lan Anh' })).toBeVisible();
  await row.getByRole('button', { name: 'Duyệt bài của Lan Anh' }).click();
  await expect(row).toHaveCount(0);

  await page.goto('/profile');
  await page.getByRole('link', { name: 'Xem ảnh đã lưu và lịch sử thử' }).click();
  page.on('dialog', (confirm) => confirm.accept());
  await page.getByRole('button', { name: 'Xóa toàn bộ lịch sử và ảnh' }).click();
  await expect(page.getByText('Bạn chưa lưu ảnh nào.')).toBeVisible();
  await expect(page.getByText('Chưa có lượt thử nào.')).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  await showPublicImages(guest.context());
  await guest.goto('/community');
  const card = guest.getByRole('article').filter({ hasText: title });
  await expect(card.getByRole('img')).toBeVisible();
  await page.goto(postUrl);
  await isLoaded(page, 'Ảnh thử màu của Lan Anh');
  await page.getByRole('button', { name: 'Xóa bài' }).click();
  await expect(page).toHaveURL('/community');
});

test('khách được mời đăng nhập; lưu lỗi thì báo và thử lại được', async ({ browser, page: guest }) => {
  await tryPhoto(guest);
  await expect(saveButton(guest)).toHaveCount(0);
  await guest.getByRole('main').getByRole('link', { name: 'Đăng nhập' }).click();
  await expect(guest).toHaveURL('/login');

  const page = await signIn(browser);
  await tryPhoto(page);
  const refuse = { status: 502, json: { error: { code: 'STORAGE_FAILED', message: 'Kho ảnh đang gặp sự cố. Hãy thử lại sau' } } };
  await page.route('**/results?*', (route) => route.fulfill(refuse));
  const dialog = await save(page, true);
  await expect(dialog.getByRole('alert')).toContainText('Kho ảnh đang gặp sự cố');
  await page.unroute('**/results?*');
  await page.route('**/input?*', (route) => route.fulfill(refuse));
  await dialog.getByRole('button', { name: 'Lưu ảnh' }).click();
  await expect(dialog.getByRole('status')).toContainText('chưa lưu được ảnh gốc');
  await dialog.getByRole('button', { name: 'Tiếp tục thử' }).click();

  // Đổi màu rồi lưu ngay, trước khi màu mới kịp được ghi nhận
  await page.getByRole('group', { name: /^Màu:/ }).getByRole('radio').nth(1).check({ force: true });
  await expect((await save(page)).getByRole('status')).toContainText('Đã lưu ảnh.');
  await page.goto('/profile/try-on');
  await expect(savedImages(page)).toHaveCount(2);
  page.on('dialog', (confirm) => confirm.accept());
  await page.getByRole('button', { name: /^Xóa ảnh thử màu/ }).first().click();
  await expect(savedImages(page)).toHaveCount(1);
});

test('không tràn ngang', async ({ browser }, info) => {
  const page = await signIn(browser);
  await tryPhoto(page);
  await expect((await save(page, true)).getByRole('status')).toContainText('Đã lưu ảnh.');
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const check = async (name: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} ${width}`).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`${name}-${width}.png`), fullPage: name === 'history' });
    };
    await page.goto('/profile/try-on');
    await isLoaded(page, /^Ảnh đã thử màu/);
    await check('history');
    await page.getByRole('button', { name: /^Chia sẻ ảnh/ }).click();
    await check('share');
    await tryPhoto(page);
    await saveButton(page).click();
    await check('save');
  }
});
