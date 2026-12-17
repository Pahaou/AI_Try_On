import { prisma } from '../../db.js';

/** Một thời điểm chọn đúng các dòng vừa bị xóa cùng lúc; { lte } chọn mọi dòng đã xóa từ trước đó. */
export type DeletedAt = Date | { lte: Date };

export const findResults = (deletedAt: DeletedAt) =>
  prisma.tryOnResult.findMany({ where: { deletedAt }, select: { id: true, outputStorageKey: true } });
export const deleteResult = (id: string) => prisma.tryOnResult.deleteMany({ where: { id } });

export const findInputs = (deletedAt: DeletedAt) =>
  prisma.tryOnSession.findMany({
    where: { inputStorageKey: { not: null }, OR: [{ deletedAt }, { inputExpiresAt: { lte: new Date() } }] },
    select: { id: true, inputStorageKey: true }
  });
export const clearInput = (id: string) =>
  prisma.tryOnSession.updateMany({ where: { id }, data: { inputStorageKey: null, inputExpiresAt: null, storeInputConsent: false } });

/** Phiên còn ảnh chưa xóa được thì giữ lại cho lượt sau. */
export const deleteEmptySessions = (deletedAt: DeletedAt) =>
  prisma.tryOnSession.deleteMany({ where: { deletedAt, inputStorageKey: null, results: { none: {} } } });

export const findPostImages = (deletedAt: DeletedAt) =>
  prisma.post.findMany({ where: { deletedAt, imageStorageKey: { not: null } }, select: { id: true, imageStorageKey: true } });
export const clearPostImage = (id: string) => prisma.post.updateMany({ where: { id }, data: { imageStorageKey: null } });
