import type { ContentStatus, Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { notify } from '../notifications/repository.js';
import type { CommunityPostInput } from './validators.js';

const community = { kind: 'COMMUNITY', deletedAt: null } satisfies Prisma.PostWhereInput;
export const visiblePost = { ...community, status: 'PUBLISHED' } satisfies Prisma.PostWhereInput;

const newestFirst = [{ createdAt: 'desc' as const }, { id: 'asc' as const }];

const postSelect = (viewerId?: string) =>
  ({
    id: true,
    title: true,
    body: true,
    imageStorageKey: true,
    status: true,
    createdAt: true,
    authorId: true,
    author: { select: { name: true } },
    _count: { select: { likes: true, comments: { where: { status: 'PUBLISHED' } } } },
    // Lượt thích của chính người xem; khách thì không khớp dòng nào
    likes: { where: viewerId ? { userId: viewerId } : { userId: { in: [] } }, select: { userId: true } }
  }) satisfies Prisma.PostSelect;

export type PostRecord = Prisma.PostGetPayload<{ select: ReturnType<typeof postSelect> }>;

const findPosts = (where: Prisma.PostWhereInput, viewerId: string | undefined, page: number, limit: number) =>
  prisma.$transaction([
    prisma.post.findMany({ where, orderBy: newestFirst, skip: (page - 1) * limit, take: limit, select: postSelect(viewerId) }),
    prisma.post.count({ where })
  ]);

export const findVisiblePosts = (viewerId: string | undefined, page: number, limit: number) =>
  findPosts(visiblePost, viewerId, page, limit);

export const findOwnPosts = (userId: string, page: number, limit: number) =>
  findPosts({ ...community, authorId: userId }, userId, page, limit);

/** Người đăng xem được bài của mình ở mọi trạng thái. */
export const readableBy = (viewerId?: string): Prisma.PostWhereInput =>
  viewerId ? { ...community, OR: [{ status: 'PUBLISHED' }, { authorId: viewerId }] } : visiblePost;

export const findPost = (id: string, viewerId?: string) =>
  prisma.post.findFirst({ where: { ...readableBy(viewerId), id }, select: postSelect(viewerId) });

type SharedImage = { tryOnResultId: string; imageStorageKey: string };

/** Bài có ảnh tạm mang dấu đã xóa tới khi ảnh tải lên xong, nên hỏng giữa chừng thì tác vụ dọn ảnh sẽ xóa ảnh. */
export const createPost = (authorId: string, data: CommunityPostInput, image?: SharedImage) =>
  prisma.post.create({
    data: { ...data, ...image, deletedAt: image && new Date(), authorId, kind: 'COMMUNITY' },
    select: { id: true, status: true }
  });

/** Trả false khi tài khoản đã bị xóa trong lúc tải ảnh lên. */
export const revealPost = async (id: string) =>
  (await prisma.post.updateMany({ where: { id, author: { deletedAt: null } }, data: { deletedAt: null } })).count > 0;

/** Nội dung đã sửa phải được duyệt lại. */
export const updatePost = async (id: string, authorId: string, data: CommunityPostInput) =>
  (await prisma.post.updateMany({ where: { ...community, id, authorId }, data: { ...data, status: 'PENDING' } })).count > 0;

export const deletePost = async (id: string, authorId: string, deletedAt: Date) =>
  (await prisma.post.updateMany({ where: { ...community, id, authorId }, data: { deletedAt } })).count > 0;

export const isVisible = async (id: string) => (await prisma.post.count({ where: { ...visiblePost, id } })) > 0;

// ---------- Thích ----------

export const addLike = (userId: string, postId: string) =>
  prisma.like.upsert({ where: { userId_postId: { userId, postId } }, update: {}, create: { userId, postId } });

export const removeLike = (userId: string, postId: string) => prisma.like.deleteMany({ where: { userId, postId } });

// ---------- Bình luận ----------

const commentSelect = {
  id: true,
  body: true,
  createdAt: true,
  userId: true,
  user: { select: { name: true } }
} satisfies Prisma.CommentSelect;

export type CommentRecord = Prisma.CommentGetPayload<{ select: typeof commentSelect }>;

export const findComments = (postId: string, page: number, limit: number) => {
  const where = { postId, status: 'PUBLISHED' } satisfies Prisma.CommentWhereInput;
  return prisma.$transaction([
    prisma.comment.findMany({ where, orderBy: newestFirst, skip: (page - 1) * limit, take: limit, select: commentSelect }),
    prisma.comment.count({ where })
  ]);
};

export const createComment = (postId: string, userId: string, body: string) =>
  prisma.$transaction(async (tx) => {
    const { post, ...comment } = await tx.comment.create({
      data: { postId, userId, body },
      select: { ...commentSelect, post: { select: { authorId: true } } }
    });
    if (post.authorId !== userId) await notify(tx, post.authorId, 'POST_COMMENTED', postId);
    return comment;
  });

export const deleteComment = async (id: string, userId: string) =>
  (await prisma.comment.deleteMany({ where: { id, userId } })).count > 0;

// ---------- Kiểm duyệt ----------

export const findPostsByStatus = (status: ContentStatus, page: number, limit: number) => {
  const where: Prisma.PostWhereInput = { ...community, status };
  return prisma.$transaction([
    prisma.post.findMany({
      where,
      orderBy: newestFirst,
      skip: (page - 1) * limit,
      take: limit,
      select: { id: true, title: true, body: true, imageStorageKey: true, createdAt: true, updatedAt: true, author: { select: { name: true } } }
    }),
    prisma.post.count({ where })
  ]);
};

/** Trả false khi không còn bài, hoặc bài đã đổi so với `updatedAt`. Trạng thái không đổi thì không báo lại. */
export const setPostStatus = (id: string, status: ContentStatus, updatedAt?: Date) =>
  prisma.$transaction(async (tx) => {
    const where = { ...community, id, updatedAt };
    const { count } = await tx.post.updateMany({ where: { ...where, status: { not: status } }, data: { status } });
    if (count === 0) return (await tx.post.count({ where })) > 0;
    const { authorId } = await tx.post.findUniqueOrThrow({ where: { id }, select: { authorId: true } });
    await notify(tx, authorId, status === 'PUBLISHED' ? 'POST_PUBLISHED' : 'POST_HIDDEN', id);
    return true;
  });

export const setCommentStatus = (id: string, status: ContentStatus) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.comment.updateMany({ where: { id, status: { not: status } }, data: { status } });
    if (count === 0) return (await tx.comment.count({ where: { id } })) > 0;
    if (status === 'HIDDEN') {
      const { userId, postId } = await tx.comment.findUniqueOrThrow({ where: { id }, select: { userId: true, postId: true } });
      await notify(tx, userId, 'COMMENT_HIDDEN', postId);
    }
    return true;
  });
