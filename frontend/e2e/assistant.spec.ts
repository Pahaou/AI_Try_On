import { expect, test, type Page } from '@playwright/test';

const ENDPOINT = '**/api/v1/assistant/messages';
const panel = (page: Page) => page.getByRole('dialog', { name: 'Trợ lý làm đẹp' });
const openPanel = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tư vấn', exact: true }).click();
};

test('hỏi, xem gợi ý, hỏi tiếp và mở sản phẩm', async ({ page }) => {
  const { items } = await (await page.request.get('/api/v1/products?q=velvet')).json();
  const sent: { role: string; content: string }[][] = [];
  // Câu trả lời của mô hình được kiểm tra ở test của backend
  await page.route(ENDPOINT, async (route) => {
    sent.push(route.request().postDataJSON().messages);
    await new Promise((done) => setTimeout(done, 300));
    await route.fulfill({ json: { reply: `Câu trả lời ${sent.length}`, products: items } });
  });
  await openPanel(page);
  await expect(panel(page).getByLabel('Câu hỏi của bạn')).toBeFocused();
  await expect(panel(page)).toContainText('được gửi tới Google Gemini');

  await panel(page).getByRole('button', { name: 'Son nào hợp để đi làm hằng ngày?' }).click();
  await expect(panel(page)).toContainText('Trợ lý đang trả lời');
  await expect(panel(page)).toContainText('Câu trả lời 1');
  await panel(page).getByLabel('Câu hỏi của bạn').fill('Còn màu nào nhạt hơn?');
  await page.keyboard.press('Enter');
  await expect(panel(page)).toContainText('Câu trả lời 2');
  await expect(panel(page).getByLabel('Câu hỏi của bạn')).toHaveValue('');
  expect(sent[1]).toEqual([
    { role: 'user', content: 'Son nào hợp để đi làm hằng ngày?' },
    { role: 'assistant', content: 'Câu trả lời 1' },
    { role: 'user', content: 'Còn màu nào nhạt hơn?' }
  ]);

  await panel(page).getByRole('link', { name: 'Velvet Lip Color', exact: true }).last().click();
  await expect(page).toHaveURL(/\/products\/velvet-lip-color$/);
  await expect(panel(page)).toBeHidden();
  // Hội thoại còn nguyên khi sang trang khác, mất khi tải lại
  await page.getByRole('button', { name: 'Tư vấn', exact: true }).click();
  await expect(panel(page)).toContainText('Câu trả lời 2');
  await page.reload();
  await page.getByRole('button', { name: 'Tư vấn', exact: true }).click();
  await expect(panel(page)).not.toContainText('Câu trả lời 2');
});

test('chưa có khóa thì báo rõ, giữ câu hỏi và đóng được bằng Esc', async ({ page }) => {
  await openPanel(page);
  const input = panel(page).getByLabel('Câu hỏi của bạn');
  await input.fill('Son nào lâu trôi?');
  await panel(page).getByRole('button', { name: 'Gửi câu hỏi' }).click();
  await expect(panel(page).getByRole('alert')).toHaveText('Cửa hàng chưa bật trợ lý tư vấn');
  await expect(input).toHaveValue('Son nào lâu trôi?');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Tư vấn', exact: true })).toBeFocused();
});

for (const [width, height] of [[320, 568], [375, 800], [1280, 720]]) {
  test(`khung tư vấn vừa màn hình ${width}x${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const { items } = await (await page.request.get('/api/v1/products')).json();
    await page.route(ENDPOINT, (route) =>
      route.fulfill({ json: { reply: `${'Bạn có thể thử son tông đất. '.repeat(12)}${'a'.repeat(80)}`, products: items.slice(0, 4) } })
    );
    await openPanel(page);
    await page.screenshot({ path: info.outputPath('empty.png') });
    await panel(page).getByRole('button', { name: 'Son nào hợp' }).click();
    await expect(panel(page).getByRole('list', { name: 'Sản phẩm gợi ý' }).getByRole('listitem')).toHaveCount(4);
    const log = panel(page).getByRole('log');
    // Đọc được câu trả lời từ đầu
    await expect(log.getByText('Son nào hợp để đi làm hằng ngày?')).toBeInViewport({ ratio: 1 });
    expect(await log.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const box = (await panel(page).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    await page.screenshot({ path: info.outputPath('answer.png') });
    // Cuối trang: nút mở không che liên kết ở chân trang
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const button = (await page.getByRole('button', { name: 'Tư vấn', exact: true }).boundingBox())!;
    const link = (await page.getByRole('contentinfo').getByRole('link').last().boundingBox())!;
    expect(link.y + link.height).toBeLessThanOrEqual(button.y);
  });
}
