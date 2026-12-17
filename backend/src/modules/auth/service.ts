import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/error.js';
import { sendPasswordReset } from '../../services/email.js';
import { purgeNow } from '../media/service.js';
import { hashPassword, verifyPassword } from './password.js';
import * as repository from './repository.js';
import { hashToken, randomToken, signAccessToken } from './tokens.js';
import type { Registration } from './validators.js';

export const SESSION_MS = 30 * 24 * 60 * 60_000;
/** Tải lại trang giữa chừng có thể làm mất cookie mới, nên token vừa đổi còn dùng được trong khoảng này. */
const REUSE_GRACE_MS = 10_000;
const RESET_MS = 30 * 60_000;
const RESET_COOLDOWN_MS = 60_000;

const toPublicUser = ({ id, email, name, roles }: repository.UserRow) => ({
  id,
  email,
  name,
  roles: roles.map(({ role }) => role.code)
});

export type CurrentUser = ReturnType<typeof toPublicUser>;

export async function getActiveUser(id: string) {
  const user = await repository.findUser(id);
  return user && toPublicUser(user);
}

async function openSession(user: CurrentUser) {
  const refreshToken = randomToken();
  await repository.createRefreshToken(user.id, hashToken(refreshToken), new Date(Date.now() + SESSION_MS));
  return { user, accessToken: await signAccessToken(user.id), refreshToken };
}

export async function register({ email, password, name }: Registration) {
  const user = await repository.createUser({ email, name, passwordHash: await hashPassword(password) });
  if (!user) throw new HttpError(409, 'CONFLICT', 'Email này đã được đăng ký');
  return openSession(toPublicUser(user));
}

export async function login(email: string, password: string) {
  const user = await repository.findCredentials({ email });
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!user || !valid) throw new HttpError(401, 'UNAUTHENTICATED', 'Email hoặc mật khẩu không đúng');
  return openSession(toPublicUser(user));
}

export async function refresh(refreshToken: string) {
  const expired = new HttpError(401, 'UNAUTHENTICATED', 'Phiên đăng nhập đã hết hạn');
  const tokenHash = hashToken(refreshToken);
  const fresh = await repository.consumeRefreshToken(tokenHash);
  const token = await repository.findRefreshToken(tokenHash);
  if (!token || token.expiresAt <= new Date()) throw expired;
  if (!fresh && (!token.revokedAt || token.revokedAt.getTime() < Date.now() - REUSE_GRACE_MS)) {
    // Token cũ bị dùng lại: có thể đã bị đánh cắp, nên đóng mọi phiên của người này
    await repository.deleteRefreshTokens(token.userId);
    throw expired;
  }
  const user = await getActiveUser(token.userId);
  if (!user) throw expired;
  return openSession(user);
}

export const logout = (refreshToken: string) => repository.deleteRefreshToken(hashToken(refreshToken));

export async function requestPasswordReset(email: string) {
  const user = await repository.findCredentials({ email });
  // Chặn việc dùng form này để gửi dồn dập email cho người khác
  if (!user || (await repository.hasResetTokenSince(user.id, new Date(Date.now() - RESET_COOLDOWN_MS)))) return;
  const token = randomToken();
  await repository.replaceResetToken(user.id, hashToken(token), new Date(Date.now() + RESET_MS));
  // Token nằm sau dấu # nên trình duyệt không gửi nó tới máy chủ hay ghi vào log
  await sendPasswordReset(user.email, user.name, `${env.APP_URL}/reset-password#token=${token}`);
}

export async function resetPassword(token: string, password: string) {
  if (!(await repository.resetPassword(hashToken(token), await hashPassword(password)))) {
    throw new HttpError(400, 'INVALID_RESET_TOKEN', 'Liên kết đã hết hạn hoặc đã được dùng');
  }
}

export const updateName = async (id: string, name: string) => toPublicUser(await repository.updateName(id, name));

async function requirePassword(id: string, password: string) {
  const user = await repository.findCredentials({ id });
  if (!(await verifyPassword(password, user?.passwordHash))) {
    throw new HttpError(403, 'WRONG_PASSWORD', 'Mật khẩu hiện tại không đúng');
  }
}

/** Đóng mọi phiên khác rồi mở phiên mới cho thiết bị đang dùng. */
export async function changePassword(user: CurrentUser, currentPassword: string, newPassword: string) {
  await requirePassword(user.id, currentPassword);
  await repository.changePassword(user.id, await hashPassword(newPassword));
  return openSession(user);
}

export async function deleteAccount(id: string, password: string) {
  await requirePassword(id, password);
  const deletedAt = new Date();
  await repository.anonymizeUser(id, deletedAt);
  purgeNow(deletedAt);
}
