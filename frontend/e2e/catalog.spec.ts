import { expect, test, type Page } from '@playwright/test';

const cards = (page: Page) => page.getByRole('main').getByRole('article');
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('trang chủ lấy dữ liệu từ API và dẫn tới trang thử màu', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== 'localhost') external.push(request.url());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Nổi bật' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Nổi bật' }).getByRole('article')).toHaveCount(4);
  await expect(page.getByRole('region', { name: 'Danh mục' }).getByRole('link')).toHaveText([
    'Má hồng', 'Phấn mắt', 'Phấn nền', 'Son môi'
  ]);
  // Font tự phục vụ, không gọi Google
  expect(external).toEqual([]);

  const shade = page.getByRole('list', { name: 'Chọn một màu để thử' }).getByRole('link').nth(2);
  const name = (await shade.textContent())!;
  await shade.click();
  await expect(page).toHaveURL(/\/try-on\?shade=/);
  await expect(page.getByRole('radio', { name })).toBeChecked();
});

test('tìm không dấu, lọc, sắp xếp và giữ trạng thái trên URL', async ({ page }) => {
  await page.goto('/products');
  await expect(page.getByRole('status')).toHaveText('6 sản phẩm');

  await page.getByRole('searchbox').fill('son moi');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('3 sản phẩm');
  await page.getByLabel('Thương hiệu').selectOption({ label: 'Mai Beauty' });
  await page.getByLabel('Sắp xếp').selectOption({ label: 'Giá cao đến thấp' });
  await expect(page.getByRole('status')).toHaveText('2 sản phẩm');
  await expect(cards(page).getByRole('heading')).toHaveText(['Son satin Phố cổ', 'Velvet Lip Color']);

  await page.reload();
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByRole('searchbox')).toHaveValue('son moi');

  await page.getByRole('searchbox').fill('không tồn tại');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Không có sản phẩm nào khớp')).toBeVisible();
  await page.getByRole('link', { name: 'Xóa bộ lọc' }).click();
  await expect(page.getByRole('status')).toHaveText('6 sản phẩm');
  await expect(page.getByRole('searchbox')).toHaveValue('');

  // Mọi sản phẩm mẫu đều thử được, nên kiểm tra thêm bộ lọc có tới API
  const filtered = page.waitForRequest(/\/products\?.*tryOn=true/);
  await page.getByLabel('Có thể thử ảo').check();
  await filtered;
  await expect(page.getByRole('status')).toHaveText('6 sản phẩm');
});

test('phân trang', async ({ page }) => {
  // Catalog mẫu ít hơn một trang, nên yêu cầu API thật trả trang nhỏ hơn
  await page.route('**/api/v1/products?*', (route) => route.continue({ url: `${route.request().url()}&limit=4` }));
  await page.goto('/products?sort=price_asc');
  await expect(page.getByText('Trang 1 / 2')).toBeVisible();
  await page.getByRole('link', { name: 'Trang sau' }).click();
  await expect(page).toHaveURL(/sort=price_asc&page=2/);
  await expect(cards(page)).toHaveCount(2);
  await page.getByLabel('Sắp xếp').selectOption('');
  await expect(page).not.toHaveURL(/page=/);
});

test('chi tiết sản phẩm: chọn màu, phiên bản và thử đúng màu đó', async ({ page }) => {
  await page.goto('/products');
  await page.getByRole('link', { name: 'Son satin Phố cổ', exact: true }).click();
  await expect(page).toHaveTitle('Son satin Phố cổ | Mai Beauty');
  await page.getByText('Nâu gốm', { exact: true }).click();
  await expect(page.getByRole('table')).toContainText('SPC-P03');
  await expect(page.getByRole('heading', { name: 'Thành phần' })).toBeVisible();
  await page.getByRole('link', { name: 'Thử màu Nâu gốm' }).click();
  await expect(page.getByRole('radio', { name: 'Nâu gốm' })).toBeChecked();

  // Sản phẩm không hỗ trợ thử ảo thì không có nút thử; giá khác nhau theo dung tích
  await page.route('**/api/v1/products/kem-nen-lua-mong-nhe', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), tryOnType: null } });
  });
  await page.goto('/products/kem-nen-lua-mong-nhe');
  await expect(page.getByRole('row')).toHaveCount(3);
  await expect(page.getByRole('main').getByRole('link', { name: /^Thử màu/ })).toHaveCount(0);

  await page.goto('/products/khong-co');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy sản phẩm' })).toBeVisible();
});

test('API lỗi thì báo và thử lại được', async ({ page }) => {
  await page.route('**/api/v1/products*', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto('/products');
  await expect(page.getByRole('alert')).toContainText('Chưa tải được sản phẩm');
  await page.unroute('**/api/v1/products*');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(cards(page)).toHaveCount(6);
});

test('menu trên điện thoại', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'Menu chính' });
  await expect(menu).toBeHidden();
  await page.getByRole('button', { name: 'Mở menu' }).click();
  await menu.getByRole('link', { name: 'Má hồng' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Má hồng');
  await expect(menu).toBeHidden();
  await expect(cards(page)).toHaveCount(1);
});

for (const width of [320, 375, 768, 1280]) {
  test(`không tràn ngang ở ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 });
    for (const [name, path] of [['home', '/'], ['list', '/products'], ['detail', '/products/kem-nen-lua-mong-nhe']]) {
      await page.goto(path);
      await expect(name === 'detail' ? page.getByRole('table') : cards(page).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });
    }
  });
}
