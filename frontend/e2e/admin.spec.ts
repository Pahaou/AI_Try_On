import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ADMIN, FACE_FILE, showPublicImages } from './fixtures';

const PASSWORD = 'mat-khau-dai';
const unique = () => crypto.randomUUID().slice(0, 8);

async function login(page: Page, { email, password }: { email: string; password: string }, next = '/admin') {
  await page.goto(next);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('main').getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(next);
}

async function adminApi(request: APIRequestContext) {
  const { accessToken } = await (await request.post('/api/v1/auth/login', { data: ADMIN })).json();
  const headers = { Authorization: `Bearer ${accessToken}` };
  return {
    get: async (path: string) => (await request.get(`/api/v1/admin/${path}`, { headers })).json(),
    patch: (path: string, data: object) => request.patch(`/api/v1/admin/${path}`, { headers, data }),
    remove: (path: string) => request.delete(`/api/v1/admin/${path}`, { headers })
  };
}
async function register(request: APIRequestContext) {
  const email = `${crypto.randomUUID()}@e2e.test`;
  const { accessToken } = await (await request.post('/api/v1/auth/register', { data: { email, password: PASSWORD, name: 'Lan Anh' } })).json();
  return { email, password: PASSWORD, headers: { Authorization: `Bearer ${accessToken}` } };
}

// Database _e2e được giữ giữa các lần chạy, và các tệp khác đếm số sản phẩm đang bán
test.afterAll(async ({ request }) => {
  const api = await adminApi(request);
  for (const { id } of (await api.get('products?q=E2E&status=ACTIVE&limit=48')).items) await api.patch(`products/${id}`, { status: 'ARCHIVED' });
  for (const { id } of (await api.get('posts?limit=48')).items) await api.remove(`posts/${id}`);
  for (const { id, name } of await api.get('categories')) {
    if (name.startsWith('E2E')) await api.remove(`categories/${id}`);
    else await api.remove(`categories/${id}/image`);
  }
});

test('khu vực quản trị: khách phải đăng nhập, người thường không thấy gì', async ({ page, request }) => {
  const customer = await register(request);
  await page.goto('/admin/users');
  await expect(page).toHaveURL('/login');
  await login(page, customer, '/admin/users');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Quản trị' })).toHaveCount(0);
});

test('tạo sản phẩm có màu, ảnh và SKU, đăng bán, khách thử được màu đó, thống kê tăng', async ({ page }) => {
  test.setTimeout(120_000);
  await showPublicImages(page.context());
  const name = `Son E2E ${unique()}`;
  await login(page, ADMIN);
  await page.getByRole('link', { name: 'Quản trị', exact: true }).click();
  const total = page.locator('div', { has: page.getByText('Tổng lượt thử', { exact: true }) }).last().locator('dd');
  const before = Number((await total.innerText()).replace(/\D/g, ''));

  await page.getByRole('link', { name: 'Sản phẩm', exact: true }).click();
  await page.getByRole('link', { name: 'Thêm sản phẩm' }).click();
  await page.getByLabel('Tên sản phẩm').fill(name);
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Đường dẫn trang')).toHaveValue(name.toLowerCase().replaceAll(' ', '-'));
  await page.getByRole('combobox', { name: 'Danh mục' }).selectOption('Son môi');
  await page.getByLabel('Thương hiệu').selectOption({ index: 1 });
  await page.getByLabel('Giá (₫)').fill('199000');
  await page.getByLabel('Loại thử ảo').selectOption('Son');
  await page.getByLabel('Mô tả').fill('Son để kiểm thử.');
  await page.getByLabel('Thành phần').fill('Sáp ong\n\nDầu jojoba');
  await page.getByLabel('Ảnh sản phẩm').setInputFiles(FACE_FILE);
  await expect(page.getByRole('img', { name: 'Ảnh vừa chọn' })).toBeVisible();
  const color = (position: number) => page.getByRole('group', { name: `Màu ${position}`, exact: true });
  await color(1).getByLabel('Tên màu').fill('Hồng E2E');
  await color(1).getByLabel('Mã HEX').fill('#C9737B');
  await page.getByRole('button', { name: 'Thêm màu khác' }).click();
  await page.getByRole('button', { name: 'Thêm màu khác' }).click();
  await color(2).getByLabel('Tên màu').fill('Bỏ đi');
  await page.getByRole('button', { name: 'Bỏ màu 2' }).click();
  await color(2).getByLabel('Tên màu').fill('Cam E2E');
  await color(2).getByLabel('Mã HEX').fill('#C2664A');
  await color(2).getByLabel('Ảnh của màu này').setInputFiles(FACE_FILE);
  await page.getByRole('button', { name: 'Tạo sản phẩm' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);

  for (const label of ['01 Hồng E2E', '03 Cam E2E']) await expect(page.locator('summary', { hasText: label })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Sửa ảnh 2' }).getByLabel('Hiện khi chọn màu').locator('option:checked')).toHaveText('03 Cam E2E');

  await page.getByText('Thêm màu mới').click();
  const shade = page.getByRole('form', { name: 'Thêm màu' });
  await shade.getByLabel('Tên màu').fill('Đỏ E2E');
  await shade.getByLabel('Mã màu').fill('00');
  await shade.getByLabel('Mã HEX').fill('#9B1C31');
  await expect(shade.getByLabel('Chọn màu trên bảng màu')).toHaveValue('#9b1c31');
  await shade.getByLabel('Ảnh của màu này').setInputFiles(FACE_FILE);
  await shade.getByRole('button', { name: 'Thêm màu' }).click();
  await expect(page.locator('summary', { hasText: '00 Đỏ E2E' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Ảnh 3', exact: true })).toBeVisible();

  const upload = page.getByRole('form', { name: 'Thêm ảnh', exact: true });
  // Ảnh 1 đã có từ lúc tạo sản phẩm
  const first = page.getByRole('img', { name: 'Ảnh 1', exact: true });
  await expect(first).toBeVisible();
  // Ảnh lớn hơn giới hạn 5 MB được thu nhỏ trong trình duyệt
  const large = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(2400, 1800);
    const pixels = new ImageData(2400, 1800);
    for (let i = 0; i < pixels.data.length; i++) pixels.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
    canvas.getContext('2d')!.putImageData(pixels, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    return new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(blob);
    });
  });
  const buffer = Buffer.from(large, 'base64');
  expect(buffer.length).toBeGreaterThan(6 * 1024 * 1024);
  await upload.getByLabel('Tệp ảnh').setInputFiles({ name: 'lon.png', mimeType: 'image/png', buffer });
  const added = page.getByRole('img', { name: 'Ảnh 4', exact: true });
  await added.scrollIntoViewIfNeeded();
  await expect.poll(() => added.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([1600, 1200]);
  const oldUrl = (await first.getAttribute('src'))!;
  const replace = page.getByRole('form', { name: 'Thay ảnh 1' });
  await replace.getByLabel('Tệp ảnh').setInputFiles(FACE_FILE);
  await expect(first).not.toHaveAttribute('src', oldUrl);
  await expect(page.getByRole('img', { name: 'Ảnh 2', exact: true })).toBeVisible();
  const second = page.getByRole('form', { name: 'Sửa ảnh 2' });
  await second.getByLabel('Hiện khi chọn màu').selectOption('00 Đỏ E2E');
  await second.getByRole('button', { name: 'Lưu màu và thứ tự' }).click();
  await expect(second.getByRole('status')).toHaveText('Đã lưu.');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Xóa ảnh 1' }).click();
  await expect(page.getByRole('img', { name: 'Ảnh 4', exact: true })).toHaveCount(0);

  await page.getByText('Thêm phiên bản mới').click();
  const variant = page.getByRole('form', { name: 'Thêm phiên bản' });
  const sku = `E2E-${unique()}`;
  await variant.getByLabel('Mã SKU').fill(sku);
  await variant.getByRole('combobox', { name: 'Màu' }).selectOption('00 Đỏ E2E');
  await variant.getByLabel('Tồn kho').fill('5');
  await variant.getByRole('button', { name: 'Thêm phiên bản' }).click();
  await expect(page.getByText(`${sku}, còn 5`)).toBeVisible();

  const details = page.getByRole('form', { name: 'Thông tin sản phẩm' });
  await details.getByLabel('Trạng thái').selectOption('Đang bán');
  await details.getByRole('button', { name: 'Lưu sản phẩm' }).click();
  await expect(details.getByRole('status')).toHaveText('Đã lưu.');

  await page.getByRole('link', { name: 'Xem trang sản phẩm' }).click();
  await expect(page.getByText('Dầu jojoba')).toBeVisible();
  const gallery = page.getByRole('list', { name: 'Ảnh sản phẩm' }).getByRole('img');
  // Hai ảnh của màu 00 và một ảnh chung
  await expect(gallery).toHaveCount(3);
  await page.getByRole('main').getByText('Cam E2E').click();
  await expect(gallery).toHaveCount(1);
  await page.getByRole('main').getByRole('link', { name: /Thử/ }).first().click();
  await expect(page).toHaveURL(/\/try-on\?shade=/);
  const finished = page.waitForResponse((r) => r.url().includes('/tryon/sessions/') && r.request().method() === 'PATCH', { timeout: 60_000 });
  await page.locator('input[type=file]').first().setInputFiles(FACE_FILE);
  expect((await finished).ok()).toBe(true);

  await page.getByRole('link', { name: 'Quản trị', exact: true }).click();
  await expect.poll(async () => Number((await total.innerText()).replace(/\D/g, ''))).toBeGreaterThan(before);
});

test('tạo sản phẩm mà tải ảnh lỗi: sản phẩm vẫn còn, được nhắc thêm lại ảnh', async ({ page }) => {
  await login(page, ADMIN, '/admin/products/new');
  const name = `E2E lỗi ảnh ${unique()}`;
  await page.getByLabel('Tên sản phẩm').fill(name);
  await page.keyboard.press('Tab');
  await page.getByRole('combobox', { name: 'Danh mục' }).selectOption('Son môi');
  await page.getByLabel('Thương hiệu').selectOption({ index: 1 });
  await page.getByLabel('Giá (₫)').fill('1000');
  await page.getByLabel('Tên màu').fill('Đỏ');
  await page.getByLabel('Mã HEX').fill('#B3202C');
  // Đuôi .jpg nhưng nội dung không phải ảnh
  await page.getByLabel('Ảnh sản phẩm').setInputFiles({ name: 'hong.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('hỏng') });
  await page.getByRole('button', { name: 'Tạo sản phẩm' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.getByRole('alert')).toContainText('mới tải được 0/1 ảnh. Hãy thêm ảnh còn thiếu ở mục Ảnh hoặc Màu bên dưới. Chỉ nhận ảnh JPEG');
  await page.goto(`/admin/products?q=${encodeURIComponent(name)}`);
  await expect(page.getByText('chưa có ảnh')).toBeVisible();
});

test('ảnh danh mục: đặt thì hiện trên trang chủ, gỡ thì trở lại danh sách chữ', async ({ page }) => {
  await showPublicImages(page.context());
  await login(page, ADMIN, '/admin/categories');
  const row = page.getByRole('listitem').filter({ has: page.locator('summary', { hasText: 'Son môi' }) });
  await row.locator('summary').click();
  await row.getByLabel('Tệp ảnh').setInputFiles(FACE_FILE);
  await expect(row.getByRole('img', { name: 'Ảnh danh mục Son môi' })).toBeVisible();

  const tile = page.getByRole('region', { name: 'Danh mục' }).getByRole('link', { name: 'Son môi' }).locator('img');
  await page.goto('/');
  await tile.scrollIntoViewIfNeeded();
  await expect.poll(() => tile.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  await page.goto('/admin/categories');
  await row.locator('summary').click();
  page.once('dialog', (dialog) => dialog.accept());
  await row.getByRole('button', { name: 'Gỡ ảnh' }).click();
  await expect(row.getByRole('button', { name: 'Thêm ảnh' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Danh mục' }).getByRole('link', { name: 'Son môi' })).toBeVisible();
  await expect(tile).toHaveCount(0);
});

test('danh mục: thêm, sửa, xóa; danh mục còn sản phẩm không có nút xóa', async ({ page }) => {
  await login(page, ADMIN, '/admin/categories');
  const name = `E2E ${unique()}`;
  const add = page.getByRole('form', { name: 'Thêm danh mục' });
  await add.getByLabel('Tên').fill(name);
  await page.keyboard.press('Tab');
  await add.getByRole('button', { name: 'Thêm danh mục' }).click();
  const row = page.getByRole('listitem').filter({ has: page.locator('summary', { hasText: name }) });
  await row.locator('summary').click();
  await row.getByLabel('Tên').fill(`${name} mới`);
  await row.getByRole('button', { name: 'Lưu' }).click();
  await expect(row.locator('summary')).toContainText(`${name} mới`);
  page.once('dialog', (dialog) => dialog.accept());
  await row.getByRole('button', { name: 'Xóa danh mục' }).click();
  await expect(row).toHaveCount(0);

  const used = page.getByRole('listitem').filter({ has: page.locator('summary', { hasText: 'Son môi' }) });
  await used.locator('summary').click();
  await expect(used.getByText('Chỉ xóa được khi không còn sản phẩm nào')).toBeVisible();
  await expect(used.getByRole('button', { name: 'Xóa danh mục' })).toHaveCount(0);
});

test('bài Beauty Tips: bản nháp, đăng lên trang chủ, rồi xóa', async ({ page }) => {
  const title = `Chọn màu son ${unique()}`;
  await showPublicImages(page.context());
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mới nhất' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Beauty Tips' })).toHaveCount(0);

  await login(page, ADMIN, '/admin/posts');
  await page.getByRole('link', { name: 'Viết bài' }).click();
  await page.getByLabel('Tiêu đề').fill(title);
  await page.getByLabel('Nội dung').fill('Đoạn mở đầu.\n\n<b>Đoạn hai</b>.');
  await page.getByRole('button', { name: 'Tạo bài' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(page.getByRole('link', { name: 'Xem bài đã đăng' })).toHaveCount(0);

  await page.getByLabel('Trạng thái').selectOption('Đã đăng');
  await page.getByRole('button', { name: 'Lưu bài' }).click();
  await expect(page.getByRole('link', { name: 'Xem bài đã đăng' })).toBeVisible();
  const editUrl = page.url();
  await page.getByLabel('Tệp ảnh').setInputFiles(FACE_FILE);
  await expect(page.getByRole('img', { name: 'Ảnh hiện tại' })).toBeVisible();

  await page.goto('/');
  await page.getByRole('region', { name: 'Beauty Tips' }).getByRole('link', { name: title }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(page.getByRole('article')).toContainText('<b>Đoạn hai</b>.');
  await expect(page.getByRole('article').locator('img')).toBeVisible();
  const publicUrl = page.url();

  await page.goto(editUrl);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Xóa bài' }).click();
  await expect(page).toHaveURL('/admin/posts');
  await page.goto(publicUrl);
  await expect(page.getByRole('heading', { name: 'Không tìm thấy bài viết' })).toBeVisible();
});

test('duyệt và ẩn đánh giá', async ({ page, request }) => {
  const customer = await register(request);
  const { id: productId } = await (await request.get('/api/v1/products/velvet-lip-color')).json();
  const body = `Rất đẹp ${unique()}`;
  await request.post('/api/v1/reviews', { headers: customer.headers, data: { productId, rating: 5, body } });

  await login(page, ADMIN, '/admin/reviews');
  const row = page.getByRole('listitem').filter({ hasText: body });
  await row.getByRole('button', { name: 'Duyệt đánh giá của Lan Anh' }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('link', { name: 'Đã đăng' }).click();
  await row.getByRole('button', { name: 'Ẩn đánh giá của Lan Anh' }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('link', { name: 'Đã ẩn' }).click();
  await expect(row).toBeVisible();
});

test('khóa tài khoản: người đó không đăng nhập được nữa; quản trị viên không tự khóa mình', async ({ page, request }) => {
  const customer = await register(request);
  await login(page, ADMIN, '/admin/users');
  await page.getByLabel('Tìm kiếm').fill(customer.email);
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
  await expect(page.getByText('1 người dùng', { exact: true })).toBeVisible();

  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: `Khóa: ${customer.email}`, exact: true }).click();
  await expect(page.getByText('đang hoạt động')).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: `Khóa: ${customer.email}`, exact: true }).click();
  await expect(page.getByText('đã khóa')).toBeVisible();
  expect((await request.post('/api/v1/auth/login', { data: { email: customer.email, password: PASSWORD } })).status()).toBe(401);

  await page.getByLabel('Tìm kiếm').fill(ADMIN.email);
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
  await expect(page.getByText('Tài khoản của bạn')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Khóa/ })).toHaveCount(0);
});

for (const width of [320, 768, 1280]) {
  test(`trang quản trị không tràn ngang ở ${width}px`, async ({ page, request }, info) => {
    await page.setViewportSize({ width, height: 800 });
    await login(page, ADMIN);
    const api = await adminApi(request);
    const { id } = (await api.get('products?q=velvet')).items[0];
    const paths = ['', '/products', `/products/${id}`, '/categories', '/brands', '/reviews', '/community', '/reports', '/posts', '/posts/new', '/users'];
    for (const path of paths) {
      await page.goto(`/admin${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('status', { name: 'Đang tải' })).toHaveCount(0);
      for (const summary of (await page.locator('summary').all()).slice(0, 2)) await summary.click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`admin${path.replaceAll('/', '-')}.png`), fullPage: true });
    }
  });
}
