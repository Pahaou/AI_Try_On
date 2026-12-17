import type { ReviewStatus } from './account';
import type { Product, Shade } from './catalog';

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

export type Page<T> = { items: T[]; page: number; limit: number; total: number };

export type ProductRow = {
  id: string;
  name: string;
  price: string;
  status: ProductStatus;
  isFeatured: boolean;
  category: { name: string };
  brand: { name: string };
  /** Ảnh đại diện */
  imageUrl: string | null;
  shadeCount: number;
  variantCount: number;
};

export type AdminShade = Shade & { isActive: boolean };

export type AdminVariant = {
  id: string;
  shadeId: string | null;
  sku: string;
  sizeLabel: string | null;
  price: string | null;
  stock: number;
  isActive: boolean;
};

export type AdminImage = { id: string; shadeId: string | null; sortOrder: number; url: string };

export type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  brandId: string;
  description: string;
  usageInstructions: string | null;
  price: string;
  tryOnType: Product['tryOnType'];
  isFeatured: boolean;
  status: ProductStatus;
  ingredients: string[];
  shades: AdminShade[];
  variants: AdminVariant[];
  images: AdminImage[];
};

/** Danh mục hoặc thương hiệu; chỉ danh mục có parentId và imageUrl. */
export type TaxonomyRow = {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  imageUrl?: string | null;
  productCount: number;
};

export type UserRow = {
  id: string;
  email: string;
  name: string;
  status: 'ACTIVE' | 'DISABLED';
  roles: string[];
  createdAt: string;
};

export type ReviewRow = {
  id: string;
  rating: number;
  body: string | null;
  createdAt: string;
  product: { name: string; slug: string };
  user: { name: string };
};

export type CommunityPostRow = {
  id: string;
  title: string | null;
  body: string;
  imageUrl: string | null;
  authorName: string;
  createdAt: string;
  /** Gửi lại khi duyệt, để máy chủ biết bài có bị sửa sau khi tải hay không */
  updatedAt: string;
};

export type ReportRow = {
  id: string;
  reason: string;
  reporterName: string;
  createdAt: string;
  target: {
    type: 'POST' | 'COMMENT' | 'REVIEW';
    id: string;
    title?: string | null;
    body: string | null;
    imageUrl?: string | null;
    status: ReviewStatus;
    authorName: string;
    postId?: string;
    rating?: number;
    productSlug?: string;
  };
};

export type PostStatus = 'PENDING' | 'PUBLISHED';
export type PostRow = { id: string; title: string; slug: string; status: PostStatus; createdAt: string };
export type Post = PostRow & { body: string; imageUrl: string | null };

export type Dashboard = {
  users: number;
  products: number;
  pendingReviews: number;
  pendingPosts: number;
  openReports: number;
  tryOns: { total: number; succeeded: number; failed: number; successRate: number | null };
  topProducts: { id: string; name: string; count: number }[];
  topShades: { id: string; name: string; hexColor: string; productName: string; count: number }[];
};
