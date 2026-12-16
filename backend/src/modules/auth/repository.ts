import { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';

const activeUser = { status: 'ACTIVE', deletedAt: null } satisfies Prisma.UserWhereInput;
const userSelect = {
  id: true,
  email: true,
  name: true,
  roles: { select: { role: { select: { code: true } } } }
} satisfies Prisma.UserSelect;

export type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;

export const findUser = (id: string) => prisma.user.findFirst({ where: { ...activeUser, id }, select: userSelect });

export const findCredentials = (where: { id: string } | { email: string }) =>
  prisma.user.findFirst({ where: { ...activeUser, ...where }, select: { ...userSelect, passwordHash: true } });

/** Trả null khi email đã có người dùng, kể cả khi hai yêu cầu đăng ký chạy song song. */
export async function createUser(data: { email: string; name: string; passwordHash: string }) {
  try {
    return await prisma.user.create({
      data: { ...data, roles: { create: { role: { connect: { code: 'USER' } } } } },
      select: userSelect
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
    throw error;
  }
}

export const updateName = (id: string, name: string) =>
  prisma.user.update({ where: { id }, data: { name }, select: userSelect });

// ---------- Refresh token ----------
// revokedAt chỉ có nghĩa "đã đổi lấy token mới". Đăng xuất và đổi mật khẩu xóa hẳn dòng.

export const createRefreshToken = (userId: string, tokenHash: string, expiresAt: Date) =>
  prisma.$transaction([
    prisma.refreshToken.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } }),
    prisma.refreshToken.create({ data: { userId, tokenHash, expiresAt } })
  ]);

/** Đánh dấu token đã dùng. Chỉ một yêu cầu nhận được true, kể cả khi gọi song song. */
export async function consumeRefreshToken(tokenHash: string) {
  const { count } = await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
    data: { revokedAt: new Date() }
  });
  return count > 0;
}

export const findRefreshToken = (tokenHash: string) => prisma.refreshToken.findUnique({ where: { tokenHash } });
export const deleteRefreshToken = (tokenHash: string) => prisma.refreshToken.deleteMany({ where: { tokenHash } });
export const deleteRefreshTokens = (userId: string) => prisma.refreshToken.deleteMany({ where: { userId } });

// ---------- Mật khẩu ----------

export const changePassword = (id: string, passwordHash: string) =>
  prisma.$transaction([
    prisma.user.update({ where: { id }, data: { passwordHash } }),
    prisma.refreshToken.deleteMany({ where: { userId: id } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: id } })
  ]);

export const hasResetTokenSince = async (userId: string, since: Date) =>
  (await prisma.passwordResetToken.count({ where: { userId, createdAt: { gt: since } } })) > 0;

/** Mỗi người chỉ có một liên kết còn hiệu lực. */
export const replaceResetToken = (userId: string, tokenHash: string, expiresAt: Date) =>
  prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId } }),
    prisma.passwordResetToken.create({ data: { userId, tokenHash, expiresAt } })
  ]);

/** Dùng token và đổi mật khẩu trong một transaction. Trả false nếu token sai, hết hạn hoặc đã dùng. */
export const resetPassword = (tokenHash: string, passwordHash: string) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.passwordResetToken.updateMany({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() }, user: activeUser },
      data: { usedAt: new Date() }
    });
    if (count === 0) return false;
    const { userId } = await tx.passwordResetToken.findUniqueOrThrow({ where: { tokenHash } });
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await tx.refreshToken.deleteMany({ where: { userId } });
    return true;
  });

/**
 * Giữ lại dòng users để đơn hàng không mất tham chiếu, nhưng không còn dữ liệu nhận ra được người dùng.
 * Phiên thử, kết quả và bài viết được đánh dấu xóa để tác vụ dọn ảnh xử lý.
 */
export async function anonymizeUser(id: string) {
  const deletedAt = new Date();
  const owned = { where: { userId: id } };
  await prisma.$transaction([
    prisma.refreshToken.deleteMany(owned),
    prisma.passwordResetToken.deleteMany(owned),
    prisma.favorite.deleteMany(owned),
    prisma.review.deleteMany(owned),
    prisma.notification.deleteMany(owned),
    prisma.comment.deleteMany(owned),
    prisma.like.deleteMany(owned),
    prisma.cart.deleteMany(owned),
    prisma.userRole.deleteMany(owned),
    prisma.tryOnResult.updateMany({ where: { session: { userId: id }, deletedAt: null }, data: { deletedAt } }),
    prisma.tryOnSession.updateMany({ where: { userId: id, deletedAt: null }, data: { deletedAt } }),
    // Bài Beauty Tips là nội dung của cửa hàng, không phải của riêng người viết
    prisma.post.updateMany({ where: { authorId: id, kind: 'COMMUNITY', deletedAt: null }, data: { deletedAt } }),
    prisma.user.update({
      where: { id },
      data: { email: `${id}@deleted.invalid`, name: 'Tài khoản đã xóa', passwordHash: '', status: 'DISABLED', deletedAt }
    })
  ]);
}
