import type { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { publicProduct } from '../catalog/repository.js';
import type { FinishSession } from './validators.js';

export const findTryableShade = (id: string) =>
  prisma.productShade.findFirst({
    where: { id, isActive: true, product: { ...publicProduct, tryOnType: { not: null } } },
    select: { id: true, productId: true }
  });

export const createSession = (shadeId: string, productId: string, userId?: string) =>
  prisma.tryOnSession.create({
    data: { shadeId, productId, userId, processingStartedAt: new Date() },
    select: { id: true, status: true }
  });

/** Phiên của khách có userId là null. */
const ownedBy = (id: string, userId: string | null) => ({ id, userId, deletedAt: null }) satisfies Prisma.TryOnSessionWhereInput;

/** Trả số dòng đã đổi. Điều kiện PROCESSING bảo đảm mỗi phiên chỉ kết thúc một lần, kể cả khi gọi song song. */
export async function finishSession(id: string, userId: string | null, outcome: FinishSession) {
  const { count } = await prisma.tryOnSession.updateMany({
    where: { ...ownedBy(id, userId), status: 'PROCESSING' },
    data: { ...outcome, processingFinishedAt: new Date() }
  });
  return count;
}

export const sessionExists = async (id: string, userId: string | null) =>
  (await prisma.tryOnSession.count({ where: ownedBy(id, userId) })) > 0;

// ---------- Lưu ảnh ----------

const visibleResult = { deletedAt: null } satisfies Prisma.TryOnResultWhereInput;

type NewResult = { id: string; outputStorageKey: string; intensity: number; consentVersion: string };

/**
 * Ghi sự đồng ý và tạo dòng kết quả còn mang dấu đã xóa. Ảnh tải lên xong mới bỏ dấu,
 * nên hỏng giữa chừng thì tác vụ dọn ảnh sẽ xóa. Trả false khi phiên không thuộc người này.
 */
export const createHiddenResult = (sessionId: string, userId: string, { intensity, consentVersion, ...data }: NewResult) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.tryOnSession.updateMany({
      where: { ...ownedBy(sessionId, userId), status: 'SUCCEEDED' },
      data: { storeResultConsent: true, consentVersion, consentAt: new Date() }
    });
    if (count === 0) return false;
    await tx.tryOnResult.create({ data: { ...data, sessionId, parameters: { intensity }, deletedAt: new Date() } });
    return true;
  });

/** Trả false khi phiên hoặc tài khoản đã bị xóa trong lúc tải ảnh lên. */
export const revealResult = async (id: string) =>
  (await prisma.tryOnResult.updateMany({ where: { id, session: { deletedAt: null } }, data: { deletedAt: null } })).count > 0;

const withResult = (id: string, userId: string) => ({ ...ownedBy(id, userId), results: { some: visibleResult } });

/** Ảnh gốc chỉ được lưu kèm một kết quả, để người dùng luôn thấy và xóa được nó. */
export const setInput = async (id: string, userId: string, inputStorageKey: string, inputExpiresAt: Date, consentVersion: string) =>
  (
    await prisma.tryOnSession.updateMany({
      where: withResult(id, userId),
      data: { inputStorageKey, inputExpiresAt, storeInputConsent: true, consentVersion, consentAt: new Date() }
    })
  ).count > 0;

export const setInputExpiry = async (id: string, userId: string, inputExpiresAt: Date) =>
  (await prisma.tryOnSession.updateMany({ where: withResult(id, userId), data: { inputExpiresAt } })).count > 0;

// ---------- Lịch sử ----------

const tried = { product: { select: { name: true, slug: true } }, shade: { select: { name: true, hexColor: true } } } as const;
const newestFirst = [{ createdAt: 'desc' as const }, { id: 'asc' as const }];

export const findSessions = (userId: string, page: number, limit: number) => {
  const where = { userId, deletedAt: null, status: 'SUCCEEDED' } satisfies Prisma.TryOnSessionWhereInput;
  return prisma.$transaction([
    prisma.tryOnSession.findMany({
      where,
      orderBy: newestFirst,
      skip: (page - 1) * limit,
      take: limit,
      select: { id: true, createdAt: true, ...tried, _count: { select: { results: { where: visibleResult } } } }
    }),
    prisma.tryOnSession.count({ where })
  ]);
};

const ownResult = (userId: string) => ({ ...visibleResult, session: { userId, deletedAt: null } }) satisfies Prisma.TryOnResultWhereInput;

export const findResults = (userId: string, page: number, limit: number) => {
  const where = ownResult(userId);
  return prisma.$transaction([
    prisma.tryOnResult.findMany({
      where,
      orderBy: newestFirst,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        createdAt: true,
        outputStorageKey: true,
        session: { select: { inputStorageKey: true, inputExpiresAt: true, ...tried } }
      }
    }),
    prisma.tryOnResult.count({ where })
  ]);
};

export const findResultKey = async (id: string, userId: string) =>
  (await prisma.tryOnResult.findFirst({ where: { ...ownResult(userId), id }, select: { outputStorageKey: true } }))?.outputStorageKey;

// ---------- Xóa ----------

/** Xóa kết quả cuối cùng của một phiên thì ảnh gốc của phiên đó cũng hết hạn ngay. */
export const deleteResult = (id: string, userId: string, deletedAt: Date) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.tryOnResult.updateMany({ where: { ...ownResult(userId), id }, data: { deletedAt } });
    await tx.tryOnSession.updateMany({
      where: { results: { some: { id }, none: visibleResult }, inputStorageKey: { not: null } },
      data: { inputExpiresAt: deletedAt }
    });
    return count > 0;
  });

/** Không có id thì xóa toàn bộ lịch sử. */
export const deleteSessions = (userId: string, deletedAt: Date, id?: string) =>
  prisma.$transaction(async (tx) => {
    const session = { id, userId, deletedAt: null };
    await tx.tryOnResult.updateMany({ where: { ...visibleResult, session }, data: { deletedAt } });
    return (await tx.tryOnSession.updateMany({ where: session, data: { deletedAt } })).count > 0;
  });
