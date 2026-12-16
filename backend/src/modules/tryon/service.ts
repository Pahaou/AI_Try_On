import { HttpError } from '../../middleware/error.js';
import * as repository from './repository.js';
import type { FinishSession } from './validators.js';

export async function createSession(shadeId: string) {
  const shade = await repository.findTryableShade(shadeId);
  if (!shade) throw new HttpError(404, 'NOT_FOUND', 'Màu này không còn bán hoặc chưa hỗ trợ thử ảo');
  return repository.createSession(shade.id, shade.productId);
}

export async function finishSession(id: string, outcome: FinishSession) {
  if ((await repository.finishSession(id, outcome)) > 0) return;
  if (await repository.sessionExists(id)) throw new HttpError(409, 'CONFLICT', 'Phiên thử đã kết thúc');
  throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy phiên thử');
}
