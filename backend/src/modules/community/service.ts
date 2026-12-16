import type { ContentStatus } from '@prisma/client';
import { HttpError } from '../../middleware/error.js';
import { postNotFound } from '../posts/service.js';
import * as repository from './repository.js';
import type { CommunityPostInput } from './validators.js';

// Bài của người khác cũng trả 404, để không lộ bài chưa duyệt
const assertPost = (found: boolean) => {
  if (!found) throw postNotFound();
};
const assertComment = (found: boolean) => {
  if (!found) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy bình luận');
};

const toPost = ({ authorId, author, _count, likes, ...post }: repository.PostRecord, viewerId?: string) => ({
  ...post,
  kind: 'COMMUNITY',
  authorName: author.name,
  own: authorId === viewerId,
  liked: likes.length > 0,
  likeCount: _count.likes,
  commentCount: _count.comments
});

const toComment = ({ userId, user, ...comment }: repository.CommentRecord, viewerId?: string) => ({
  ...comment,
  authorName: user.name,
  own: userId === viewerId
});

export async function listPosts(viewerId: string | undefined, page: number, limit: number) {
  const [rows, total] = await repository.findVisiblePosts(viewerId, page, limit);
  return { items: rows.map((row) => toPost(row, viewerId)), page, limit, total };
}

export async function listOwnPosts(userId: string, page: number, limit: number) {
  const [rows, total] = await repository.findOwnPosts(userId, page, limit);
  return { items: rows.map((row) => toPost(row, userId)), page, limit, total };
}

export async function getPost(id: string, viewerId?: string) {
  const post = await repository.findPost(id, viewerId);
  if (!post) throw postNotFound();
  return toPost(post, viewerId);
}

export const createPost = repository.createPost;

export const updatePost = async (id: string, userId: string, data: CommunityPostInput) =>
  assertPost(await repository.updatePost(id, userId, data));

export const deletePost = async (id: string, userId: string) => assertPost(await repository.deletePost(id, userId));

export async function like(id: string, userId: string) {
  assertPost(await repository.isVisible(id));
  await repository.addLike(userId, id);
}

export const unlike = (id: string, userId: string) => repository.removeLike(userId, id);

export async function listComments(postId: string, viewerId: string | undefined, page: number, limit: number) {
  assertPost(await repository.isVisible(postId));
  const [rows, total] = await repository.findComments(postId, page, limit);
  return { items: rows.map((row) => toComment(row, viewerId)), page, limit, total };
}

export async function createComment(postId: string, userId: string, body: string) {
  assertPost(await repository.isVisible(postId));
  return toComment(await repository.createComment(postId, userId, body), userId);
}

export const deleteComment = async (id: string, userId: string) => assertComment(await repository.deleteComment(id, userId));

// ---------- Kiểm duyệt ----------

export async function listForModeration(status: ContentStatus, page: number, limit: number) {
  const [rows, total] = await repository.findPostsByStatus(status, page, limit);
  return { items: rows.map(({ author, ...post }) => ({ ...post, authorName: author.name })), page, limit, total };
}

export async function moderatePost(id: string, status: ContentStatus, updatedAt: Date) {
  if (await repository.setPostStatus(id, status, updatedAt)) return;
  throw new HttpError(409, 'CONFLICT', 'Bài đã được sửa hoặc xóa. Tải lại trang để xem nội dung mới nhất');
}

export const hidePost = async (id: string) => assertPost(await repository.setPostStatus(id, 'HIDDEN'));

export const moderateComment = async (id: string, status: ContentStatus) =>
  assertComment(await repository.setCommentStatus(id, status));
