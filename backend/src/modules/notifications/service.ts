import { readableBy } from '../community/repository.js';
import { toExcerpt } from '../posts/service.js';
import * as repository from './repository.js';

export async function listNotifications(userId: string, page: number, limit: number) {
  const [rows, total, unread] = await repository.findNotifications(userId, page, limit);
  const postIdOf = (row: (typeof rows)[number]) => (row.payload as { postId: string }).postId;
  const posts = await repository.findPosts(rows.map(postIdOf), readableBy(userId));
  const items = rows.map((row) => {
    const post = posts.find(({ id }) => id === postIdOf(row));
    return {
      id: row.id,
      type: row.type,
      createdAt: row.createdAt,
      read: row.readAt !== null,
      /** null khi người này không còn xem được bài */
      post: post ? { id: post.id, label: post.title ?? toExcerpt(post.body) } : null
    };
  });
  return { items, page, limit, total, unread };
}

export const markRead = repository.markRead;
