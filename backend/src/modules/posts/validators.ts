import { PostKind } from '@prisma/client';
import { z } from 'zod';
import { forUpdate, pageSchema, slugSchema, textSchema } from '../../validators.js';

export const postListSchema = pageSchema.extend({ kind: z.enum(PostKind).default('ARTICLE') });

const article = z.strictObject({
  title: textSchema(200).min(1),
  slug: slugSchema(200),
  /** Văn bản thuần; dòng trống ngăn cách các đoạn */
  body: textSchema(20_000).min(1),
  /** PENDING = bản nháp */
  status: z.enum(['PENDING', 'PUBLISHED'])
});
export const createArticleSchema = article;
export const updateArticleSchema = forUpdate(article);

export type ArticleInput = z.infer<typeof createArticleSchema>;
