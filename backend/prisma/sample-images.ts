import { readFile } from 'node:fs/promises';
import { prisma } from '../src/db.js';
import { uploadImage } from '../src/services/cloudinary.js';
import { sampleProducts } from './sample-catalog.ts';

// Đưa ảnh của catalog mẫu lên Cloudinary. Chạy tay một lần, không nằm trong seed: seed chạy mỗi lần khởi động,
// nên sẽ đưa lại cả những ảnh quản trị viên đã xóa. Sản phẩm, danh mục đã có ảnh thì giữ nguyên.

// Khóa cố định theo id: chạy lại sau khi lỗi giữa chừng thì ghi đè, không để sót ảnh trên Cloudinary
async function upload(file: string, key: string) {
  await uploadImage(await readFile(new URL(`sample-images/${file}.jpg`, import.meta.url)), key, 'upload');
  console.log(`Đã tải lên ${file}`);
  return key;
}

for (const { slug, shades } of sampleProducts) {
  const product = await prisma.product.findFirst({
    where: { slug, deletedAt: null, images: { none: {} } },
    select: { id: true, shades: { select: { id: true, code: true, hexColor: true } } }
  });
  if (!product) continue;
  const data = [];
  // Cửa hàng xếp màu theo mã; ảnh bìa phải là ảnh của màu đầu tiên
  for (const [sortOrder, [code, , hexColor]] of [...shades].sort(([a], [b]) => (a < b ? -1 : 1)).entries()) {
    // Màu đã bị sửa thì ảnh mẫu không còn đúng
    const shade = product.shades.find((row) => row.code === code && row.hexColor === hexColor);
    if (!shade) continue;
    const storageKey = await upload(`${slug}_${code}`, `products/sample-${shade.id}`);
    data.push({ productId: product.id, shadeId: shade.id, sortOrder, storageKey });
  }
  await prisma.productImage.createMany({ data });
}

for (const slug of new Set(sampleProducts.map(({ category }) => category.slug))) {
  const category = await prisma.category.findFirst({ where: { slug, imageStorageKey: null }, select: { id: true } });
  if (!category) continue;
  const imageStorageKey = await upload(`category_${slug}`, `categories/sample-${category.id}`);
  await prisma.category.update({ where: { id: category.id }, data: { imageStorageKey } });
}

await prisma.$disconnect();
