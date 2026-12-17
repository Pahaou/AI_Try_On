import type { ReviewStatus } from './account';

export type CommunityPost = {
  kind: 'COMMUNITY';
  id: string;
  title: string | null;
  body: string;
  imageUrl: string | null;
  status: ReviewStatus;
  createdAt: string;
  authorName: string;
  /** Bài của người đang xem */
  own: boolean;
  liked: boolean;
  likeCount: number;
  commentCount: number;
};

export type Comment = { id: string; body: string; createdAt: string; authorName: string; own: boolean };

export type Notification = {
  id: string;
  type: 'POST_PUBLISHED' | 'POST_HIDDEN' | 'POST_COMMENTED' | 'COMMENT_HIDDEN';
  createdAt: string;
  read: boolean;
  /** null khi không còn xem được bài */
  post: { id: string; label: string } | null;
};
