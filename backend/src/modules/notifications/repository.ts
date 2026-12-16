import type { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';

type NotificationType = 'POST_PUBLISHED' | 'POST_HIDDEN' | 'POST_COMMENTED' | 'COMMENT_HIDDEN';

/** Chỉ lưu id bài. Không lưu tên hay nội dung, để xóa tài khoản không bỏ sót dữ liệu trong thông báo của người khác. */
export async function notify(tx: Prisma.TransactionClient, userId: string, type: NotificationType, postId: string) {
  // Nhiều bình luận mới ở cùng một bài chỉ cần một thông báo chưa đọc
  const unread = { userId, type, readAt: null, payload: { equals: { postId } } };
  if (type === 'POST_COMMENTED' && (await tx.notification.count({ where: unread })) > 0) return;
  await tx.notification.create({ data: { userId, type, payload: { postId } } });
}

export const findNotifications = (userId: string, page: number, limit: number) =>
  prisma.$transaction([
    prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: { id: true, type: true, payload: true, readAt: true, createdAt: true }
    }),
    prisma.notification.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, readAt: null } })
  ]);

export const findPosts = (ids: string[], readable: Prisma.PostWhereInput) =>
  prisma.post.findMany({ where: { ...readable, id: { in: ids } }, select: { id: true, title: true, body: true } });

/** Không có id thì đánh dấu tất cả. */
export const markRead = (userId: string, id?: string) =>
  prisma.notification.updateMany({ where: { userId, id, readAt: null }, data: { readAt: new Date() } });
