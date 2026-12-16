import { prisma } from '../../db.js';
import { publicProduct } from '../catalog/repository.js';
import type { FinishSession } from './validators.js';

export const findTryableShade = (id: string) =>
  prisma.productShade.findFirst({
    where: { id, isActive: true, product: { ...publicProduct, tryOnType: { not: null } } },
    select: { id: true, productId: true }
  });

export const createSession = (shadeId: string, productId: string) =>
  prisma.tryOnSession.create({
    data: { shadeId, productId, processingStartedAt: new Date() },
    select: { id: true, status: true }
  });

/** Trả số dòng đã đổi. Điều kiện PROCESSING bảo đảm mỗi phiên chỉ kết thúc một lần, kể cả khi gọi song song. */
export async function finishSession(id: string, outcome: FinishSession) {
  const { count } = await prisma.tryOnSession.updateMany({
    where: { id, status: 'PROCESSING' },
    data: { ...outcome, processingFinishedAt: new Date() }
  });
  return count;
}

export const sessionExists = async (id: string) => (await prisma.tryOnSession.count({ where: { id } })) > 0;
