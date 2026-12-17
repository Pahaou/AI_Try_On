import type { ReportStatus } from '@prisma/client';
import { HttpError } from '../../middleware/error.js';
import * as community from '../community/service.js';
import { withImageUrl } from '../../services/cloudinary.js';
import * as reviews from '../reviews/service.js';
import * as repository from './repository.js';
import type { ReportInput } from './validators.js';

export async function createReport(reporterId: string, input: ReportInput) {
  const authorId = await repository.findAuthorId(input);
  if (!authorId) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy nội dung này');
  if (authorId === reporterId) throw new HttpError(409, 'CONFLICT', 'Bạn không thể báo cáo nội dung của chính mình');
  if (!(await repository.createReport(reporterId, input))) {
    throw new HttpError(409, 'CONFLICT', 'Bạn đã báo cáo nội dung này');
  }
}

/** Database bảo đảm đúng một trong ba đối tượng khác null. */
function toTarget({ post, comment, review }: repository.ReportRecord) {
  if (post) {
    const { author, ...rest } = post;
    return { type: 'POST', ...withImageUrl(rest), authorName: author.name };
  }
  if (comment) {
    const { user, ...rest } = comment;
    return { type: 'COMMENT', ...rest, authorName: user.name };
  }
  const { user, product, ...rest } = review!;
  return { type: 'REVIEW', ...rest, authorName: user.name, productSlug: product.slug };
}

export async function listReports(status: ReportStatus, page: number, limit: number) {
  const [rows, total] = await repository.findReports(status, page, limit);
  const items = rows.map((row) => {
    const { id, reason, createdAt, reporter } = row;
    return { id, reason, createdAt, reporterName: reporter.name, target: toTarget(row) };
  });
  return { items, page, limit, total };
}

/** RESOLVED ẩn nội dung và đóng mọi báo cáo còn mở về nó. DISMISSED chỉ đóng báo cáo này. */
export async function closeReport(id: string, status: 'RESOLVED' | 'DISMISSED') {
  const target = await repository.findOpenReport(id);
  if (!target) throw new HttpError(409, 'CONFLICT', 'Báo cáo này đã được xử lý');
  if (status === 'DISMISSED') {
    await repository.closeReports({ id }, status);
    return;
  }
  // Ẩn trước rồi mới đóng: lỗi giữa chừng thì báo cáo vẫn còn mở để xử lý lại
  if (target.postId) await community.hidePost(target.postId);
  else if (target.commentId) await community.moderateComment(target.commentId, 'HIDDEN');
  else await reviews.moderate(target.reviewId!, 'HIDDEN');
  await repository.closeReports(target, status);
}
