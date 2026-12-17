import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/modules/auth/password.ts';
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
      // Máy build ở xa database nên mỗi lệnh có thể mất vài trăm mili giây, mặc định 5 giây là không đủ
    }, { timeout: 60_000 });
  }
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD?.normalize('NFC');
  if (!email || !password || (await prisma.userRole.count({ where: { role: { code: 'ADMIN' } } })) > 0) return;
  if (password.length < 12) throw new Error('ADMIN_PASSWORD cần ít nhất 12 ký tự');
  // Ai cũng có thể đăng ký trước bằng email này, nên không tự nâng quyền tài khoản có sẵn
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new Error('ADMIN_EMAIL đã thuộc về một tài khoản thường, hãy dùng email khác');
  }
  await prisma.user.create({
    data: {
      email,
      name: 'Quản trị viên',
      passwordHash: await hashPassword(password),
      roles: { create: ['USER', 'ADMIN'].map((code) => ({ role: { connect: { code } } })) }
    }
  });
}

async function main() {
  for (const code of ['USER', 'ADMIN']) {
    await prisma.role.upsert({ where: { code }, update: {}, create: { code } });
  }
  await seedAdmin();
  await seedSampleCatalog();
}

main().finally(() => prisma.$disconnect());
