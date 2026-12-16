import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  for (const code of ['USER', 'ADMIN']) {
    await prisma.role.upsert({ where: { code }, update: {}, create: { code } });
  }

  // Catalog mẫu chỉ dành cho database trống, để chạy lại seed không ghi đè dữ liệu admin đã sửa.
  if ((await prisma.product.count()) > 0) return;

  await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: 'Velvet Lip Color',
        slug: 'velvet-lip-color',
        description: 'Son môi màu sắc tinh tế cho phong cách hằng ngày.',
        usageInstructions: 'Thoa một lớp mỏng từ giữa môi ra viền. Thoa thêm lớp thứ hai nếu muốn màu đậm hơn.',
        price: '320000.00',
        tryOnType: 'LIPSTICK',
        isFeatured: true,
        status: 'ACTIVE',
        category: { connectOrCreate: { where: { slug: 'son-moi' }, create: { name: 'Son môi', slug: 'son-moi' } } },
        brand: { connectOrCreate: { where: { slug: 'mai-beauty' }, create: { name: 'Mai Beauty', slug: 'mai-beauty' } } }
      }
    });

    const shades = [
      { code: 'ROSE-01', name: 'Rosewood', hexColor: '#A84F58' },
      { code: 'NUDE-02', name: 'Soft Nude', hexColor: '#B87869' },
      { code: 'BERRY-03', name: 'Berry Mood', hexColor: '#783E52' }
    ];
    for (const shade of shades) {
      const { id } = await tx.productShade.create({
        data: { ...shade, productId: product.id, finish: 'MATTE', coverage: '0.85' }
      });
      await tx.productVariant.create({
        data: { productId: product.id, shadeId: id, sku: `VLC-${shade.code}`, sizeLabel: '3.5 g', stock: 50 }
      });
    }
  });
}

main().finally(() => prisma.$disconnect());
