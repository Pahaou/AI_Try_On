export type User = { id: string; email: string; name: string; roles: string[] };

export type ReviewStatus = 'PENDING' | 'PUBLISHED' | 'HIDDEN';

export type Review = { id: string; rating: number; body: string | null; createdAt: string; authorName: string };

export type ReviewList = { items: Review[]; total: number; averageRating: number | null };

export type OwnReview = {
  id: string;
  rating: number;
  body: string | null;
  status: ReviewStatus;
  createdAt: string;
  product: { id: string; name: string; slug: string };
};
