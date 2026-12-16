import { HttpError } from '../../../middleware/error.js';
import * as repository from './repository.js';
import type { UserChanges, UserList } from './validators.js';

export async function listUsers(query: UserList) {
  const [rows, total] = await repository.findUsers(query);
  const items = rows.map(({ roles, ...user }) => ({ ...user, roles: roles.map(({ role }) => role.code) }));
  return { items, page: query.page, limit: query.limit, total };
}

export async function updateUser(id: string, adminId: string, changes: UserChanges) {
  // Nhờ vậy luôn còn ít nhất một quản trị viên
  if (id === adminId) throw new HttpError(409, 'CONFLICT', 'Bạn không thể tự khóa hoặc tự đổi quyền của mình');
  await repository.updateUser(id, changes);
}
