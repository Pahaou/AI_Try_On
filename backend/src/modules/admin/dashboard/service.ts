import * as repository from './repository.js';

export async function getDashboard(from: Date) {
  const [[users, products, pendingReviews], byStatus, topProducts, topShades] = await Promise.all([
    repository.countTotals(),
    repository.countTryOns(from),
    repository.findTopProducts(from),
    repository.findTopShades(from)
  ]);
  const count = (status: string) => byStatus.find((row) => row.status === status)?._count ?? 0;
  const succeeded = count('SUCCEEDED');
  const failed = count('FAILED');
  return {
    users,
    products,
    pendingReviews,
    tryOns: {
      total: succeeded + failed + count('PROCESSING'),
      succeeded,
      failed,
      /** 0..1, chỉ tính lần thử đã kết thúc; null khi chưa có lần nào */
      successRate: succeeded + failed > 0 ? succeeded / (succeeded + failed) : null
    },
    topProducts,
    topShades
  };
}
