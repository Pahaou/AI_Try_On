import { PrismaClient } from '@prisma/client';
import { sampleProducts } from './sample-catalog.ts';

const prisma = new PrismaClient();

async function seedSampleCatalog() {
  // Chỉ dành cho database chưa có sản phẩm thật. Sản phẩm mẫu đã có thì giữ nguyên, để không ghi đè chỉnh sửa.
  const slugs = sampleProducts.map(({ slug }) => slug);
  if ((await prisma.product.count({ where: { slug: { notIn: slugs } } })) > 0) return;
  const existing = new Set((await prisma.product.findMany({ select: { slug: true } })).map(({ slug }) => slug));

  for (const sample of sampleProducts.filter(({ slug }) => !existing.has(slug))) {
    const { category, brand, finish, coverage, skuPrefix, sizes, shades, ingredients, ...fields } = sample;
    await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          ...fields,
          status: 'ACTIVE',
          category: { connectOrCreate: { where: { slug: category.slug }, create: category } },
          brand: { connectOrCreate: { where: { slug: brand.slug }, create: brand } },
          ingredients: {
            create: ingredients.map((name, position) => ({
              position,
              ingredient: { connectOrCreate: { where: { name }, create: { name } } }
            }))
          }
        }
      });
      for (const [code, name, hexColor] of shades) {
        const { id: shadeId } = await tx.productShade.create({
          data: { productId: product.id, code, name, hexColor, finish, coverage }
        });
        await tx.productVariant.createMany({
          data: sizes.map(({ label, price, stock }, index) => ({
            productId: product.id,
            shadeId,
            sku: [skuPrefix, code, ...(index ? [index + 1] : [])].join('-'),
            sizeLabel: label,
            price,
            stock
          }))
        });
      }
    });
  }
}

async function main() {
  for (const code of ['USER', 'ADMIN']) {
    await prisma.role.upsert({ where: { code }, update: {}, create: { code } });
  }
  await seedSampleCatalog();
}

main().finally(() => prisma.$disconnect());
