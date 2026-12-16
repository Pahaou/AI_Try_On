import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { sendPasswordReset } from '../src/services/email.js';

vi.mock('../src/services/email.js', () => ({ sendPasswordReset: vi.fn().mockResolvedValue(undefined) }));
const sentMail = vi.mocked(sendPasswordReset);

const AUTH = '/api/v1/auth';
const PASSWORD = 'Mật khẩu dài';
let ip = '';
let count = 0;

// Mỗi test là một người dùng ở một IP khác, để giới hạn tần suất không lẫn sang nhau
beforeEach(() => {
  ip = `10.0.0.${++count}`;
  sentMail.mockClear();
});
afterAll(() => prisma.$disconnect());

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
const call = (method: Method, path: string, { token, cookie, body }: { token?: string; cookie?: string; body?: object } = {}) => {
  const pending = request(app)[method](AUTH + path).set('X-Forwarded-For', ip);
  if (token) pending.set('Authorization', `Bearer ${token}`);
  if (cookie) pending.set('Cookie', `other=1; ${cookie}`);
  return pending.send(body);
};
const cookieOf = (response: request.Response) => String(response.headers['set-cookie']?.[0]).split(';')[0];
const register = async (overrides: object = {}) => {
  const email = `user${count}@example.test`;
  const response = await call('post', '/register', { body: { email, password: PASSWORD, name: ' Lan ', ...overrides } });
  return { email, response, token: response.body.accessToken as string, cookie: cookieOf(response) };
};
const login = (email: string, password = PASSWORD) => call('post', '/login', { body: { email, password } });
const refresh = (cookie: string) => call('post', '/refresh', { cookie });

describe('đăng ký và đăng nhập', () => {
  it('đăng ký rồi đăng nhập, email không phân biệt hoa thường', async () => {
    const { response, email } = await register();
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      user: { id: expect.any(String), email, name: 'Lan', roles: ['USER'] },
      accessToken: expect.any(String)
    });
    expect(response.headers['set-cookie'][0]).toMatch(/Path=\/api\/v1\/auth;.*HttpOnly; Secure; SameSite=Strict/);
    expect((await login(` ${email.toUpperCase()} `)).status).toBe(200);
    // Cùng mật khẩu, bộ gõ khác gửi dấu tách rời
    expect((await login(email, PASSWORD.normalize('NFD'))).status).toBe(200);

    const row = await prisma.user.findUniqueOrThrow({ where: { email }, include: { refreshTokens: true } });
    expect(row.passwordHash).toMatch(/^scrypt\$/);
    expect(JSON.stringify(row)).not.toContain(cookieOf(response).split('=')[1]);
  });

  it('sai email và sai mật khẩu trả cùng một lỗi', async () => {
    const { email } = await register();
    const wrongPassword = await login(email, 'sai-mat-khau');
    const wrongEmail = await login('khong-co@example.test');
    expect([wrongPassword.status, wrongEmail.status]).toEqual([401, 401]);
    expect(wrongPassword.body).toEqual(wrongEmail.body);
    expect(wrongPassword.headers['set-cookie']).toBeUndefined();
  });

  it('từ chối dữ liệu sai và email đã dùng, kể cả khi gửi song song', async () => {
    for (const bad of [{ email: 'abc' }, { password: '1234567' }, { name: ' ' }, { roles: ['ADMIN'] }]) {
      expect((await register(bad)).response.status).toBe(400);
    }
    const statuses = (await Promise.all([register(), register()])).map(({ response }) => response.status);
    expect(statuses.sort()).toEqual([201, 409]);
  });

  it('khóa tạm khi sai mật khẩu nhiều lần', async () => {
    const { email } = await register();
    for (let i = 0; i < 10; i++) await login(email, 'sai-mat-khau');
    expect((await login(email)).status).toBe(429);
  });
});

describe('phiên đăng nhập', () => {
  it('từ chối token thiếu, sai chữ ký, sai thuật toán, hết hạn', async () => {
    const { token } = await register();
    expect((await call('get', '/profile', { token })).body).toMatchObject({ name: 'Lan' });
    const none = `${btoa('{"alg":"none"}')}.${token.split('.')[1]}.`.replaceAll('=', '');
    for (const bad of [undefined, 'abc', `${token.slice(0, -3)}abc`, none]) {
      expect((await call('get', '/profile', { token: bad })).status).toBe(401);
    }
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 16 * 60_000 });
    const expired = await call('get', '/profile', { token });
    vi.useRealTimers();
    expect(expired.status).toBe(401);
  });

  it('khóa tài khoản có hiệu lực ngay với token còn hạn', async () => {
    const { token, cookie, email } = await register();
    await prisma.user.update({ where: { email }, data: { status: 'DISABLED' } });
    expect((await call('get', '/profile', { token })).status).toBe(401);
    expect((await refresh(cookie)).status).toBe(401);
    expect((await login(email)).status).toBe(401);
  });

  it('làm mới thì đổi token; dùng lại token cũ sau đó sẽ đóng mọi phiên', async () => {
    const { cookie, email } = await register();
    const second = await refresh(cookie);
    expect(second.status).toBe(200);
    expect(cookieOf(second)).not.toBe(cookie);
    // Trong khoảng ân hạn: hai tab, hoặc tải lại trang khi cookie mới chưa kịp về
    expect((await refresh(cookie)).status).toBe(200);

    await prisma.refreshToken.updateMany({
      where: { user: { email }, revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - 60_000) }
    });
    const reused = await refresh(cookie);
    expect(reused.status).toBe(401);
    expect(reused.headers['set-cookie'][0]).toMatch(/refresh_token=;/);
    expect((await refresh(cookieOf(second))).status).toBe(401);
  });

  it('khách không có cookie nhận 204, token lạ hoặc hết hạn nhận 401', async () => {
    expect((await call('post', '/refresh')).status).toBe(204);
    expect((await refresh('refresh_token=abc')).status).toBe(401);
    const { cookie, email } = await register();
    await prisma.refreshToken.updateMany({ where: { user: { email } }, data: { expiresAt: new Date(0) } });
    expect((await refresh(cookie)).status).toBe(401);
  });

  it('nhiều người chung một IP mở trang liên tục vẫn giữ được phiên', async () => {
    let { cookie } = await register();
    for (let i = 0; i < 61; i++) {
      const response = await refresh(cookie);
      expect(response.status).toBe(200);
      cookie = cookieOf(response);
    }
  });

  it('đăng xuất hủy token ngay, không có ân hạn', async () => {
    const { cookie } = await register();
    expect((await call('post', '/logout', { cookie })).status).toBe(204);
    expect((await refresh(cookie)).status).toBe(401);
  });
});

describe('mật khẩu', () => {
  const requestReset = async (email: string) => {
    expect((await call('post', '/password/forgot', { body: { email } })).status).toBe(202);
  };

  it('đặt lại bằng liên kết dùng một lần và đóng mọi phiên', async () => {
    const { email, cookie } = await register();
    await requestReset(email);
    await vi.waitFor(() => expect(sentMail).toHaveBeenCalledOnce());
    const [to, , link] = sentMail.mock.calls[0];
    expect(to).toBe(email);
    expect(link).toMatch(/^https:\/\/shop\.test\/reset-password#token=[\w-]{43}$/);
    const token = link.split('token=')[1];

    const reset = (password: string) => call('post', '/password/reset', { body: { token, password } });
    expect((await reset('ngan')).status).toBe(400);
    const results = await Promise.all([reset('mat-khau-moi'), reset('mat-khau-khac')]);
    expect(results.map(({ status }) => status).sort()).toEqual([204, 400]);
    expect(results.find(({ status }) => status === 400)!.body.error.code).toBe('INVALID_RESET_TOKEN');
    expect((await refresh(cookie)).status).toBe(401);
    expect((await login(email)).status).toBe(401);
  });

  it('không gửi cho email lạ, không gửi dồn dập, từ chối liên kết hết hạn', async () => {
    await requestReset('khong-co@example.test');
    const { email } = await register();
    await requestReset(email);
    await vi.waitFor(() => expect(sentMail).toHaveBeenCalledOnce());
    await requestReset(email);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(sentMail).toHaveBeenCalledOnce();

    await prisma.passwordResetToken.updateMany({ where: { user: { email } }, data: { expiresAt: new Date(0) } });
    const token = sentMail.mock.calls[0][2].split('token=')[1];
    expect((await call('post', '/password/reset', { body: { token, password: 'mat-khau-moi' } })).status).toBe(400);
    expect((await login(email)).status).toBe(200);
  });

  it('đổi mật khẩu giữ thiết bị hiện tại, đóng thiết bị khác', async () => {
    const { email, token, cookie } = await register();
    const change = (currentPassword: string) =>
      call('put', '/password', { token, body: { currentPassword, newPassword: 'mat-khau-moi' } });
    expect((await change('sai-mat-khau')).body.error.code).toBe('WRONG_PASSWORD');
    const changed = await change(PASSWORD);
    expect(changed.status).toBe(200);
    expect((await refresh(cookie)).status).toBe(401);
    expect((await refresh(cookieOf(changed))).status).toBe(200);
    expect((await login(email, 'mat-khau-moi')).status).toBe(200);
  });
});

describe('hồ sơ', () => {
  it('đổi tên, không đổi được email hay vai trò', async () => {
    const { token } = await register();
    expect((await call('patch', '/profile', { token, body: { name: 'Mai' } })).body.name).toBe('Mai');
    expect((await call('patch', '/profile', { token, body: { name: 'Mai', email: 'a@b.test' } })).status).toBe(400);
  });

  it('xóa tài khoản: ẩn danh, đánh dấu xóa dữ liệu, dùng lại được email', async () => {
    const { email, token, response } = await register();
    const userId = response.body.user.id;
    const shade = await prisma.productShade.findFirstOrThrow();
    const session = await prisma.tryOnSession.create({
      data: { userId, shadeId: shade.id, productId: shade.productId, results: { create: { outputStorageKey: 'k' } } }
    });
    await prisma.favorite.create({ data: { userId, productId: shade.productId } });

    expect((await call('delete', '/profile', { token, body: { password: 'sai-mat-khau' } })).status).toBe(403);
    expect((await call('delete', '/profile', { token, body: { password: PASSWORD } })).status).toBe(204);
    expect((await call('get', '/profile', { token })).status).toBe(401);

    const row = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { refreshTokens: true, favorites: true, roles: true }
    });
    expect(row).toMatchObject({ status: 'DISABLED', passwordHash: '', refreshTokens: [], favorites: [], roles: [] });
    expect(JSON.stringify(row)).not.toMatch(/Lan|example\.test/);
    const { deletedAt, results } = await prisma.tryOnSession.findUniqueOrThrow({
      where: { id: session.id },
      include: { results: true }
    });
    expect([deletedAt, results[0].deletedAt]).toEqual([expect.any(Date), expect.any(Date)]);
    expect((await register()).response.status).toBe(201);

    await prisma.tryOnResult.deleteMany({ where: { sessionId: session.id } });
    await prisma.tryOnSession.delete({ where: { id: session.id } });
  });
});
