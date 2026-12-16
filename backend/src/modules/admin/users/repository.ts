import type { Prisma } from '@prisma/client';
import { prisma } from '../../../db.js';
import type { UserChanges, UserList } from './validators.js';

export const findUsers = ({ q, page, limit }: UserList) => {
  const matches = q ? { contains: q, mode: 'insensitive' as const } : undefined;
  const where: Prisma.UserWhereInput = { deletedAt: null, OR: matches && [{ name: matches }, { email: matches }] };
  return prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        createdAt: true,
        roles: { select: { role: { select: { code: true } } } }
      }
    }),
    prisma.user.count({ where })
  ]);
};

/** Khóa tài khoản thì đóng luôn mọi phiên, để mở khóa không làm các phiên cũ sống lại. */
export const updateUser = (id: string, { status, roles }: UserChanges) =>
  prisma.user.update({
    where: { id, deletedAt: null },
    data: {
      status,
      refreshTokens: status === 'DISABLED' ? { deleteMany: {} } : undefined,
      roles: roles && { deleteMany: {}, create: [...new Set(roles)].map((code) => ({ role: { connect: { code } } })) }
    },
    select: { id: true }
  });
