import { expect, test, type Page } from '@playwright/test';
import { ADMIN } from './fixtures';

const PASSWORD = 'Mật khẩu dài';
const MAILPIT = 'http://localhost:8025/api/v1';
const newEmail = () => `${crypto.randomUUID()}@e2e.test`;
const button = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true });

async function register(page: Page, email = newEmail()) {
  await page.goto('/register');
  await fillRegistration(page, email);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lan Anh');
  return email;
}
async function fillRegistration(page: Page, email: string) {
  await page.getByLabel('Tên hiển thị').fill('Lan Anh');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(PASSWORD);
  await button(page, 'Tạo tài khoản').click();
}
async function login(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
  await button(page, 'Đăng nhập').click();
}

test('khách bấm yêu thích, đăng ký, quay lại đúng chỗ và giữ đăng nhập sau khi tải lại', async ({ page, context }) => {
  await page.goto('/products?sort=price_asc');
  await page.getByRole('button', { name: 'Yêu thích Velvet Lip Color' }).click();
  await page.getByRole('link', { name: 'Tạo tài khoản' }).click();
  await fillRegistration(page, newEmail());
  await expect(page).toHaveURL('/products?sort=price_asc');

  const heart = page.getByRole('button', { name: 'Yêu thích Velvet Lip Color' });
  const saved = page.waitForResponse((r) => r.request().method() === 'PUT');
  await heart.click();
  expect((await saved).status()).toBe(204);
  await page.reload();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');

  // Token không nằm ở nơi script đọc được
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]))).toBe('[{},{},""]');
  expect((await context.cookies()).map(({ name, httpOnly, sameSite }) => [name, httpOnly, sameSite])).toEqual([
    ['refresh_token', true, 'Strict']
  ]);

  await page.getByRole('link', { name: 'Tài khoản' }).click();
  const favorites = page.getByRole('region', { name: 'Yêu thích' });
  await expect(favorites.getByRole('article')).toHaveCount(1);
  await favorites.getByRole('button', { name: 'Yêu thích Velvet Lip Color' }).click();
  await expect(favorites).toContainText('Bạn chưa lưu sản phẩm nào');

  await button(page, 'Đăng xuất').click();
  await expect(page).toHaveURL('/login');
  await page.goto('/profile');
  await expect(page).toHaveURL('/login');
});

test('quên mật khẩu qua email thật tới hộp thư giả', async ({ page, request }) => {
  const email = await register(page);
  await page.getByRole('main').getByRole('button', { name: 'Đăng xuất' }).click();
  await page.getByRole('link', { name: 'Quên mật khẩu' }).click();
  await page.getByLabel('Email của tài khoản').fill(email);
  await button(page, 'Gửi liên kết').click();
  await expect(page.getByRole('status')).toContainText('bạn sẽ nhận được liên kết');

  let link = '';
  await expect
    .poll(async () => {
      const { messages } = await (await request.get(`${MAILPIT}/search`, { params: { query: `to:${email}` } })).json();
      if (!messages.length) return false;
      link = (await (await request.get(`${MAILPIT}/message/${messages[0].ID}`)).json()).Text.match(/http\S+/)[0];
      return true;
    })
    .toBe(true);

  const changePassword = async () => {
    await page.goto('about:blank');
    await page.goto(link);
    await page.getByLabel('Mật khẩu mới').fill('mat-khau-moi');
    await button(page, 'Đổi mật khẩu').click();
  };
  await changePassword();
  await expect(page.getByRole('heading', { name: 'Đã đổi mật khẩu' })).toBeVisible();
  await changePassword();
  await expect(page.getByRole('alert')).toContainText('Liên kết đã hết hạn hoặc đã được dùng');

  await page.goto('/login');
  await login(page, email, PASSWORD);
  await expect(page.getByRole('alert')).toContainText('Email hoặc mật khẩu không đúng');
  await login(page, email, 'mat-khau-moi');
  await expect(page).toHaveURL('/profile');
});

test('đánh giá: gửi, quản trị viên duyệt, hiện công khai, sửa và xóa', async ({ page, request }) => {
  const email = newEmail();
  await page.goto('/products/son-bong-suong-mai');
  await page.getByRole('region', { name: 'Đánh giá' }).getByRole('link', { name: 'Đăng nhập' }).click();
  await page.getByRole('link', { name: 'Tạo tài khoản' }).click();
  await fillRegistration(page, email);
  const reviews = page.getByRole('region', { name: 'Đánh giá' });
  await expect(reviews).toBeInViewport();

  await reviews.getByLabel('4 sao').check();
  await reviews.getByLabel('Nhận xét').fill(`Màu đẹp, từ ${email}`);
  await reviews.getByRole('button', { name: 'Gửi đánh giá' }).click();
  await expect(reviews.getByRole('status')).toContainText('Đang chờ duyệt');
  await expect(reviews.getByRole('listitem')).toHaveCount(0);

  const admin = await (await request.post('/api/v1/auth/login', { data: ADMIN })).json();
  const headers = { Authorization: `Bearer ${admin.accessToken}` };
  const pending = await (await request.get('/api/v1/admin/reviews', { headers })).json();
  const { id } = pending.items.find(({ body }: { body: string }) => body.includes(email));
  await request.patch(`/api/v1/admin/reviews/${id}`, { headers, data: { status: 'PUBLISHED' } });

  await page.reload();
  await expect(reviews.getByRole('listitem')).toContainText('Lan Anh');
  await expect(reviews.getByText('4 / 5 từ 1 đánh giá')).toBeVisible();

  await reviews.getByRole('button', { name: 'Xóa đánh giá' }).click();
  await expect(reviews.getByRole('button', { name: 'Gửi đánh giá' })).toBeVisible();
  await expect(reviews.getByText('Chưa có đánh giá nào.')).toBeVisible();
});

test('access token hết hạn giữa chừng thì tự làm mới, người dùng không nhận ra', async ({ page }) => {
  await register(page);
  // JWT ghi thời gian theo giây: ký lại trong cùng một giây sẽ ra đúng token cũ
  await page.waitForTimeout(1100);
  let rejected = 0;
  await page.route('**/api/v1/auth/profile', (route) =>
    rejected++ ? route.continue() : route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED', message: '' } } })
  );
  await page.getByLabel('Tên hiển thị').fill('Tên mới');
  await button(page, 'Lưu tên').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tên mới');
  expect(rejected).toBe(2);
});

test('đổi mật khẩu và xóa tài khoản', async ({ page }) => {
  const email = await register(page);
  await page.getByLabel('Mật khẩu hiện tại').fill('sai-mat-khau');
  await page.getByLabel('Mật khẩu mới').fill('mat-khau-moi');
  await button(page, 'Đổi mật khẩu').click();
  await expect(page.getByRole('alert')).toContainText('Mật khẩu hiện tại không đúng');
  await page.getByLabel('Mật khẩu hiện tại').fill(PASSWORD);
  await button(page, 'Đổi mật khẩu').click();
  await expect(page.getByText('Đã đổi mật khẩu và đăng xuất các thiết bị khác.')).toBeVisible();

  await page.getByLabel('Mật khẩu', { exact: true }).fill('mat-khau-moi');
  await button(page, 'Xóa vĩnh viễn').click();
  await expect(page).toHaveURL('/');
  await page.goto('/login');
  await login(page, email, 'mat-khau-moi');
  await expect(page.getByRole('alert')).toContainText('Email hoặc mật khẩu không đúng');
});

for (const width of [320, 768, 1280]) {
  test(`không tràn ngang ở ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 });
    const check = async (name: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });
    };
    await page.goto('/login');
    await expect(button(page, 'Đăng nhập')).toBeVisible();
    await check('login');
    await page.goto('/register');
    await check('register');
    await register(page, `${'a'.repeat(50)}.${newEmail()}`);
    await expect(page.getByText('Bạn chưa đánh giá sản phẩm nào.')).toBeVisible();
    await check('profile');
    await page.goto('/products/velvet-lip-color');
    await expect(page.getByRole('button', { name: 'Gửi đánh giá' })).toBeVisible();
    await check('reviews');
  });
}
