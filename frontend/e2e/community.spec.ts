import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { ADMIN } from './fixtures';

const PASSWORD = 'mat-khau-dai';
const unique = () => crypto.randomUUID().slice(0, 8);
const main = (page: Page) => page.getByRole('main');

/** Đăng ký qua API rồi mở một trình duyệt riêng đã đăng nhập bằng cookie. */
async function signIn(browser: Browser, name: string, account?: { email: string; password: string }) {
  const context = await browser.newContext();
  const { request } = context;
  const response = account
    ? await request.post('/api/v1/auth/login', { data: account })
    : await request.post('/api/v1/auth/register', { data: { email: `${crypto.randomUUID()}@e2e.test`, password: PASSWORD, name } });
  expect(response.ok()).toBe(true);
  const headers = { Authorization: `Bearer ${(await response.json()).accessToken}` };
  return { page: await context.newPage(), headers };
}

async function publish(request: APIRequestContext, author: { headers: Record<string, string> }, body: string, title = '') {
  const { id } = await (await request.post('/api/v1/posts', { headers: author.headers, data: { title, body } })).json();
  const { accessToken } = await (await request.post('/api/v1/auth/login', { data: ADMIN })).json();
  const headers = { Authorization: `Bearer ${accessToken}` };
  const { items } = await (await request.get('/api/v1/admin/community-posts?limit=48', { headers })).json();
  const { updatedAt } = items.find((row: { id: string }) => row.id === id);
  const approved = await request.patch(`/api/v1/admin/community-posts/${id}`, { headers, data: { status: 'PUBLISHED', updatedAt } });
  expect(approved.status()).toBe(204);
  return id as string;
}

test('viết bài, duyệt, thích, bình luận, nhận thông báo, báo cáo và bị ẩn', async ({ browser, page: guest }) => {
  const title = `Cách đánh má hồng ${unique()}`;
  const { page: author } = await signIn(browser, 'Lan Anh');
  const { page: reader } = await signIn(browser, 'Minh');
  const { page: admin } = await signIn(browser, '', ADMIN);

  await guest.goto('/community');
  await expect(main(guest).getByRole('link', { name: 'Đăng nhập' })).toBeVisible();

  await author.goto('/community');
  await author.getByRole('button', { name: 'Viết bài' }).click();
  await author.getByLabel('Tiêu đề').fill(title);
  await author.getByLabel('Nội dung').fill('Tán từ gò má ra thái dương.\n<b>Không phải HTML</b>');
  await author.getByRole('button', { name: 'Gửi bài' }).click();
  await author.getByRole('link', { name: 'Xem bài của bạn' }).click();
  await expect(author.getByRole('status')).toContainText('Bài đang chờ duyệt');
  const url = author.url();

  await guest.goto(url);
  await expect(guest.getByRole('heading', { name: 'Không tìm thấy bài viết' })).toBeVisible();

  await admin.goto('/admin/community');
  const row = admin.getByRole('listitem').filter({ hasText: title });
  await row.getByRole('button', { name: 'Duyệt bài của Lan Anh' }).click();
  await expect(row).toHaveCount(0);

  await reader.goto('/community');
  const card = reader.getByRole('article').filter({ hasText: title });
  const like = card.getByRole('button', { name: /lượt thích/ });
  await like.click();
  await expect(like).toHaveText('1 lượt thích');
  await card.getByRole('link', { name: /Đọc bài của Lan Anh/ }).click();
  await expect(reader).toHaveURL(url);
  await expect(reader.getByRole('article')).toContainText('<b>Không phải HTML</b>');
  await expect(reader.getByRole('button', { name: /^1 lượt thích/ })).toHaveAttribute('aria-pressed', 'true');
  await reader.getByLabel('Viết bình luận').fill('Cảm ơn bạn!');
  await reader.getByRole('button', { name: 'Gửi bình luận' }).click();
  await expect(reader.getByRole('listitem')).toContainText('Cảm ơn bạn!');
  await expect(reader.getByLabel('Viết bình luận')).toHaveValue('');

  await author.goto('/');
  await author.getByRole('link', { name: 'Thông báo (2)' }).click();
  await expect(author.getByText('Bài của bạn đã được đăng')).toBeVisible();
  const commented = author.getByRole('listitem').filter({ hasText: 'có bình luận mới' });
  await commented.getByRole('link', { name: title }).click();
  await expect(author).toHaveURL(url);
  await expect(author.getByRole('link', { name: 'Thông báo (1)' })).toBeVisible();
  await author.getByRole('link', { name: 'Thông báo (1)' }).click();
  await author.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }).click();
  await expect(author.getByRole('link', { name: 'Thông báo', exact: true })).toBeVisible();

  // Hộp báo cáo: Esc đóng và trả tiêu điểm về nút đã mở
  const report = reader.getByRole('button', { name: 'Báo cáo bài của Lan Anh' });
  await report.click();
  await expect(reader.getByRole('dialog').getByLabel('Lý do')).toBeFocused();
  await reader.keyboard.press('Escape');
  await expect(report).toBeFocused();
  await report.click();
  await reader.getByLabel('Lý do').fill('Quảng cáo');
  await reader.getByRole('button', { name: 'Gửi báo cáo' }).click();
  await expect(reader.getByRole('dialog').getByRole('status')).toContainText('Đã gửi báo cáo');
  await reader.getByRole('button', { name: 'Đóng', exact: true }).click();
  await report.click();
  await reader.getByLabel('Lý do').fill('Lần nữa');
  await reader.getByRole('button', { name: 'Gửi báo cáo' }).click();
  await expect(reader.getByRole('dialog').getByRole('alert')).toContainText('Bạn đã báo cáo nội dung này');

  await admin.goto('/admin');
  await admin.getByRole('link', { name: 'Xem báo cáo' }).click();
  const reported = admin.getByRole('listitem').filter({ hasText: title });
  await expect(reported).toContainText('Quảng cáo');
  await reported.getByRole('button', { name: 'Ẩn bài viết của Lan Anh' }).click();
  await expect(reported).toHaveCount(0);
  await guest.goto(url);
  await expect(guest.getByRole('heading', { name: 'Không tìm thấy bài viết' })).toBeVisible();

  // Người đăng sửa để gửi duyệt lại, rồi xóa
  await author.goto(url);
  await expect(author.getByRole('status')).toContainText('Bài không được đăng');
  await author.getByRole('button', { name: 'Sửa bài' }).click();
  await author.getByLabel('Nội dung').fill('Nội dung mới');
  await author.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(author.getByRole('status')).toContainText('Bài đang chờ duyệt');
  await expect(author.getByRole('article')).toContainText('Nội dung mới');
  await author.goto('/profile');
  await author.getByRole('region', { name: 'Bài viết của tôi' }).getByRole('link', { name: title }).click();
  author.once('dialog', (dialog) => dialog.accept());
  await author.getByRole('button', { name: 'Xóa bài' }).click();
  await expect(author).toHaveURL('/community');
});

test('ẩn bình luận bị báo cáo rồi hiện lại; người viết xóa bình luận của mình', async ({ browser, request }) => {
  const author = await signIn(browser, 'Lan Anh');
  const commenter = await signIn(browser, 'Minh');
  const { page: admin } = await signIn(browser, '', ADMIN);
  const id = await publish(request, author, `Bài để bình luận ${unique()}`);
  const body = `Bình luận ${unique()}`;
  await request.post(`/api/v1/posts/${id}/comments`, { headers: commenter.headers, data: { body } });

  await author.page.goto(`/community/${id}`);
  await author.page.getByRole('button', { name: 'Báo cáo bình luận của Minh' }).click();
  await author.page.getByLabel('Lý do').fill('Khiếm nhã');
  await author.page.getByRole('button', { name: 'Gửi báo cáo' }).click();
  await expect(author.page.getByRole('dialog').getByRole('status')).toBeVisible();

  await admin.goto('/admin/reports');
  const reported = admin.getByRole('listitem').filter({ hasText: body });
  await reported.getByRole('button', { name: 'Ẩn bình luận của Minh' }).click();
  await expect(reported).toHaveCount(0);
  await commenter.page.goto(`/community/${id}`);
  await expect(commenter.page.getByText('Chưa có bình luận nào.')).toBeVisible();
  await admin.getByRole('link', { name: 'Đã ẩn nội dung' }).click();
  await reported.getByRole('button', { name: 'Hiện lại bình luận của Minh' }).click();
  await expect(reported.getByRole('link', { name: 'Xem bình luận của Minh' })).toBeVisible();

  await commenter.page.reload();
  commenter.page.once('dialog', (dialog) => dialog.accept());
  await commenter.page.getByRole('button', { name: 'Xóa bình luận' }).click();
  await expect(commenter.page.getByText('Chưa có bình luận nào.')).toBeVisible();
  await request.delete(`/api/v1/posts/${id}`, { headers: author.headers });
});

test('lỗi tải, thử lại, và không tràn ngang với nội dung dài', async ({ browser, request }, info) => {
  const author = await signIn(browser, 'Ngân'.repeat(25));
  const { page } = author;
  const id = await publish(request, author, 'https://example.test/'.repeat(60), 'Dài'.repeat(60));
  await request.post(`/api/v1/posts/${id}/comments`, { headers: author.headers, data: { body: 'x'.repeat(400) } });

  await page.route('**/api/v1/posts?*', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto('/community');
  await expect(page.getByRole('alert')).toContainText('Chưa tải được bài viết');
  await page.unroute('**/api/v1/posts?*');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('article').first()).toBeVisible();

  for (const width of [320, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const [name, path, ready] of [
      ['feed', '/community', page.getByRole('article').first()],
      ['post', `/community/${id}`, page.getByText('1 bình luận')],
      ['notifications', '/notifications', page.getByRole('listitem').filter({ hasText: 'đã được đăng' })],
      ['profile', '/profile', page.getByRole('region', { name: 'Bài viết của tôi' }).getByRole('listitem')]
    ] as const) {
      await page.goto(path);
      await expect(ready).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} ${width}`).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`${name}-${width}.png`), fullPage: true });
    }
  }
  await request.delete(`/api/v1/posts/${id}`, { headers: author.headers });
});
