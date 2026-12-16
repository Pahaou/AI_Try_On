import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

let lan: string;
let mai: string;
let admin: string;

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
const call = (method: Method, path: string, token?: string, body?: object) => {
  const pending = request(app)[method](`/api/v1${path}`);
  if (token) pending.set('Authorization', `Bearer ${token}`);
  return pending.send(body);
};
const ok = async (...args: Parameters<typeof call>) => {
  const response = await call(...args);
  expect(response.status, `${args[0]} ${args[1]} ${JSON.stringify(response.body)}`).toBeLessThan(300);
  return response.body;
};
const register = async (name: string) =>
  (await ok('post', '/auth/register', undefined, { email: `${name}@community.test`, password: 'mat-khau-dai', name })).accessToken as string;

const queue = async (status = 'PENDING') => (await ok('get', `/admin/community-posts?status=${status}&limit=48`, admin)).items;
const moderate = async (id: string, status: string) => {
  const from = status === 'PUBLISHED' ? ['PENDING', 'HIDDEN'] : ['PUBLISHED', 'PENDING'];
  const rows = (await Promise.all(from.map(queue))).flat();
  return call('patch', `/admin/community-posts/${id}`, admin, { status, updatedAt: rows.find((row) => row.id === id).updatedAt });
};
const createPost = async (token: string, body: string, publish = true) => {
  const { id, status } = await ok('post', '/posts', token, { title: '', body });
  expect(status).toBe('PENDING');
  if (publish) expect((await moderate(id, 'PUBLISHED')).status).toBe(204);
  return id as string;
};
const notifications = async (token: string) => ok('get', '/notifications', token);
const feedIds = async () => (await ok('get', '/posts?kind=COMMUNITY&limit=48')).items.map(({ id }: { id: string }) => id);

beforeAll(async () => {
  [lan, mai] = await Promise.all([register('Lan'), register('Mai')]);
  admin = (await ok('post', '/auth/login', undefined, { email: 'admin@example.test', password: 'admin-password' })).accessToken;
});
// Các tệp test dùng chung database
afterAll(async () => {
  await prisma.post.deleteMany({ where: { kind: 'COMMUNITY' } });
  await prisma.review.deleteMany({ where: { user: { email: { endsWith: '@community.test' } } } });
  await prisma.$disconnect();
});

describe('bài viết', () => {
  it('chỉ người đăng thấy bài chờ duyệt; sửa thì phải duyệt lại; xóa thì mất hẳn', async () => {
    const id = await createPost(lan, ' Bài đầu tiên ', false);
    expect((await call('get', `/posts/${id}`)).status).toBe(404);
    expect((await call('get', `/posts/${id}`, mai)).status).toBe(404);
    expect(await ok('get', `/posts/${id}`, lan)).toMatchObject({ status: 'PENDING', own: true, title: null, body: 'Bài đầu tiên' });
    expect((await ok('get', '/posts/mine', lan)).items).toMatchObject([{ id, status: 'PENDING' }]);
    expect(await feedIds()).not.toContain(id);

    expect((await moderate(id, 'PUBLISHED')).status).toBe(204);
    const shown = await ok('get', `/posts/${id}`);
    expect(shown).toMatchObject({ kind: 'COMMUNITY', authorName: 'Lan', own: false, liked: false, likeCount: 0, commentCount: 0 });
    expect(JSON.stringify(shown)).not.toMatch(/authorId|@/);
    expect(await feedIds()).toContain(id);

    await ok('patch', `/posts/${id}`, lan, { title: 'Tiêu đề', body: 'Đã sửa' });
    expect(await feedIds()).not.toContain(id);
    await ok('delete', `/posts/${id}`, lan);
    expect((await call('get', `/posts/${id}`, lan)).status).toBe(404);
    expect((await ok('get', '/posts/mine', lan)).total).toBe(0);
  });

  it('không sửa, xóa được bài của người khác; người thường không duyệt được', async () => {
    const id = await createPost(lan, 'Của Lan');
    expect((await call('patch', `/posts/${id}`, mai, { body: 'x' })).status).toBe(404);
    expect((await call('delete', `/posts/${id}`, mai)).status).toBe(404);
    for (const path of ['/admin/community-posts', '/admin/reports']) expect((await call('get', path, lan)).status).toBe(403);
    expect((await call('post', '/posts', undefined, { body: 'x' })).status).toBe(401);
    for (const bad of [{ body: ' ' }, { body: 'x', status: 'PUBLISHED' }, { body: 'x', kind: 'ARTICLE' }, { body: 'x'.repeat(5001) }]) {
      expect((await call('post', '/posts', lan, bad)).status, JSON.stringify(bad).slice(0, 60)).toBe(400);
    }
  });

  it('không duyệt nhầm nội dung vừa bị sửa', async () => {
    const id = await createPost(lan, 'Nội dung lành mạnh', false);
    const { updatedAt } = (await queue()).find((row: { id: string }) => row.id === id);
    await ok('patch', `/posts/${id}`, lan, { body: 'Nội dung đã tráo' });
    expect((await call('patch', `/admin/community-posts/${id}`, admin, { status: 'PUBLISHED', updatedAt })).status).toBe(409);
    expect(await feedIds()).not.toContain(id);
  });

  it('không dùng được API này cho bài Beauty Tips', async () => {
    const article = { title: 'Mẹo', slug: 'meo-cong-dong', body: 'Nội dung', status: 'PUBLISHED' };
    const { id } = await ok('post', '/admin/posts', admin, article);
    expect((await call('delete', `/posts/${id}`, admin)).status).toBe(404);
    expect((await call('put', `/posts/${id}/like`, lan)).status).toBe(404);
    expect(await ok('get', '/posts/meo-cong-dong')).toMatchObject({ kind: 'ARTICLE' });
    expect(await feedIds()).not.toContain(id);
    await ok('delete', `/admin/posts/${id}`, admin);
  });

  it('token hết hạn trả 401 thay vì bị coi là khách', async () => {
    expect((await call('get', '/posts?kind=COMMUNITY', 'het-han')).status).toBe(401);
  });
});

describe('thích và bình luận', () => {
  it('thích nhiều lần chỉ tính một; bài chưa đăng thì không thích được', async () => {
    const id = await createPost(lan, 'Để thích');
    for (let i = 0; i < 2; i++) await ok('put', `/posts/${id}/like`, mai);
    expect(await ok('get', `/posts/${id}`, mai)).toMatchObject({ liked: true, likeCount: 1 });
    expect(await ok('get', `/posts/${id}`, lan)).toMatchObject({ liked: false, likeCount: 1 });
    await ok('delete', `/posts/${id}/like`, mai);
    expect(await ok('get', `/posts/${id}`, mai)).toMatchObject({ liked: false, likeCount: 0 });
    const pending = await createPost(lan, 'Chưa đăng', false);
    expect((await call('put', `/posts/${pending}/like`, mai)).status).toBe(404);
    expect((await call('post', `/posts/${pending}/comments`, mai, { body: 'x' })).status).toBe(404);
  });

  it('bình luận hiện ngay, chỉ người viết xóa được, quản trị viên ẩn được', async () => {
    const id = await createPost(lan, 'Để bình luận');
    const comment = await ok('post', `/posts/${id}/comments`, mai, { body: 'Đẹp quá' });
    expect(comment).toMatchObject({ body: 'Đẹp quá', authorName: 'Mai', own: true });
    const list = (token?: string) => ok('get', `/posts/${id}/comments`, token);
    expect(await list()).toMatchObject({ total: 1, items: [{ id: comment.id, own: false }] });
    expect(JSON.stringify(await list())).not.toContain('userId');
    expect((await call('delete', `/comments/${comment.id}`, lan)).status).toBe(404);

    await ok('patch', `/admin/comments/${comment.id}`, admin, { status: 'HIDDEN' });
    expect((await list()).total).toBe(0);
    expect((await ok('get', `/posts/${id}`)).commentCount).toBe(0);
    await ok('patch', `/admin/comments/${comment.id}`, admin, { status: 'PUBLISHED' });
    expect((await list()).total).toBe(1);
    await ok('delete', `/comments/${comment.id}`, mai);
    expect((await list()).total).toBe(0);
  });
});

describe('thông báo', () => {
  it('báo khi bài được đăng, bị ẩn và có bình luận; không báo cho chính mình', async () => {
    const author = await register('Tac-gia');
    const id = await createPost(author, 'Bài có thông báo');
    await ok('post', `/posts/${id}/comments`, author, { body: 'Tự bình luận' });
    expect(await notifications(author)).toMatchObject({ unread: 1, items: [{ type: 'POST_PUBLISHED', post: { id, label: 'Bài có thông báo' } }] });

    for (const body of ['một', 'hai']) await ok('post', `/posts/${id}/comments`, mai, { body });
    const page = await notifications(author);
    expect(page.items.map(({ type }: { type: string }) => type)).toEqual(['POST_COMMENTED', 'POST_PUBLISHED']);
    expect(JSON.stringify(page)).not.toContain('Mai');

    // Đọc rồi thì bình luận sau lại báo tiếp
    expect((await call('patch', `/notifications/${page.items[0].id}`, mai, { read: true })).status).toBe(204);
    expect((await notifications(author)).unread).toBe(2);
    await ok('patch', `/notifications/${page.items[0].id}`, author, { read: true });
    expect((await notifications(author)).unread).toBe(1);
    await ok('post', `/posts/${id}/comments`, mai, { body: 'ba' });
    expect((await notifications(author)).unread).toBe(2);

    expect((await moderate(id, 'HIDDEN')).status).toBe(204);
    expect((await notifications(author)).items[0]).toMatchObject({ type: 'POST_HIDDEN', read: false, post: { id } });
    await ok('patch', '/notifications', author, { read: true });
    expect((await notifications(author)).unread).toBe(0);
    await ok('delete', `/posts/${id}`, author);
    expect((await notifications(author)).items[0].post).toBeNull();
    expect((await call('get', '/notifications')).status).toBe(401);
  });
});

describe('báo cáo', () => {
  const open = async () => (await ok('get', '/admin/reports?limit=48', admin)).items;

  it('ẩn nội dung thì đóng mọi báo cáo về nó; bỏ qua thì nội dung còn nguyên', async () => {
    const id = await createPost(lan, 'Bài bị báo cáo');
    const comment = await ok('post', `/posts/${id}/comments`, lan, { body: 'Bình luận bị báo cáo' });
    const other = await register('Binh');
    for (const token of [mai, other]) await ok('post', '/reports', token, { postId: id, reason: 'Spam' });
    await ok('post', '/reports', mai, { commentId: comment.id, reason: 'Không phù hợp' });
    expect((await call('post', '/reports', mai, { postId: id, reason: 'Lần nữa' })).status).toBe(409);
    expect((await call('post', '/reports', lan, { postId: id, reason: 'Tự báo cáo' })).status).toBe(409);

    const reports = await open();
    expect(reports).toHaveLength(3);
    const dashboard = await ok('get', `/admin/dashboard?from=${new Date().toISOString()}`, admin);
    expect(dashboard).toMatchObject({ openReports: 3, pendingPosts: (await queue()).length });
    const onComment = reports.find(({ target }: any) => target.type === 'COMMENT');
    expect(onComment).toMatchObject({ reason: 'Không phù hợp', reporterName: 'Mai', target: { id: comment.id, postId: id, authorName: 'Lan' } });
    await ok('patch', `/admin/reports/${onComment.id}`, admin, { status: 'DISMISSED' });
    expect((await ok('get', `/posts/${id}/comments`)).total).toBe(1);

    const [onPost] = reports.filter(({ target }: any) => target.type === 'POST');
    await ok('patch', `/admin/reports/${onPost.id}`, admin, { status: 'RESOLVED' });
    expect((await call('get', `/posts/${id}`)).status).toBe(404);
    expect(await open()).toEqual([]);
    expect((await ok('get', '/admin/reports?status=RESOLVED', admin)).items).toMatchObject([{ target: { status: 'HIDDEN' } }, {}]);
    expect((await call('patch', `/admin/reports/${onPost.id}`, admin, { status: 'DISMISSED' })).status).toBe(409);
  });

  it('báo cáo được đánh giá đã đăng; nội dung không công khai thì 404', async () => {
    const { id: productId } = await ok('get', '/products/velvet-lip-color');
    const review = await ok('post', '/reviews', lan, { productId, rating: 1, body: 'Đánh giá xấu' });
    expect((await call('post', '/reports', mai, { reviewId: review.id, reason: 'x' })).status).toBe(404);
    await ok('patch', `/admin/reviews/${review.id}`, admin, { status: 'PUBLISHED' });
    await ok('post', '/reports', mai, { reviewId: review.id, reason: 'x' });
    const [report] = await open();
    expect(report.target).toMatchObject({ type: 'REVIEW', rating: 1, productSlug: 'velvet-lip-color' });
    await ok('patch', `/admin/reports/${report.id}`, admin, { status: 'RESOLVED' });
    expect((await ok('get', '/products/velvet-lip-color/reviews')).total).toBe(0);
  });

  it('từ chối báo cáo sai dạng, và bỏ khỏi danh sách khi người đăng tự xóa bài', async () => {
    const id = await createPost(lan, 'Sẽ tự xóa');
    for (const bad of [{ reason: 'x' }, { postId: id, reason: ' ' }, { postId: id, commentId: id, reason: 'x' }]) {
      expect((await call('post', '/reports', mai, bad)).status).toBe(400);
    }
    expect((await call('post', '/reports', undefined, { postId: id, reason: 'x' })).status).toBe(401);
    await ok('post', '/reports', mai, { postId: id, reason: 'x' });
    expect(await open()).toHaveLength(1);
    await ok('delete', `/posts/${id}`, lan);
    expect(await open()).toEqual([]);
  });
});
