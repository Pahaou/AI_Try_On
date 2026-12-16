import type { ShadeFinish, TryOnType } from '@prisma/client';

/** [mã, tên, mã màu] */
type SampleShade = [code: string, name: string, hexColor: string];

type SampleProduct = {
  name: string;
  slug: string;
  category: { name: string; slug: string };
  brand: { name: string; slug: string };
  description: string;
  usageInstructions: string;
  price: string;
  tryOnType: TryOnType;
  isFeatured?: boolean;
  finish: ShadeFinish;
  coverage: string;
  skuPrefix: string;
  sizes: { label: string; price?: string; stock: number }[];
  shades: SampleShade[];
  ingredients: string[];
};

const LIPS = { name: 'Son môi', slug: 'son-moi' };
const CHEEKS = { name: 'Má hồng', slug: 'ma-hong' };
const EYES = { name: 'Phấn mắt', slug: 'phan-mat' };
const BASE = { name: 'Phấn nền', slug: 'phan-nen' };
const MAI = { name: 'Mai Beauty', slug: 'mai-beauty' };
const LUA = { name: 'Lụa Studio', slug: 'lua-studio' };

/** Catalog mẫu. Thương hiệu và sản phẩm đều là hư cấu. */
export const sampleProducts: SampleProduct[] = [
  {
    name: 'Velvet Lip Color',
    slug: 'velvet-lip-color',
    category: LIPS,
    brand: MAI,
    description: 'Son môi màu sắc tinh tế cho phong cách hằng ngày.',
    usageInstructions: 'Thoa một lớp mỏng từ giữa môi ra viền. Thoa thêm lớp thứ hai nếu muốn màu đậm hơn.',
    price: '320000',
    tryOnType: 'LIPSTICK',
    isFeatured: true,
    finish: 'MATTE',
    coverage: '0.85',
    skuPrefix: 'VLC',
    sizes: [{ label: '3.5 g', stock: 50 }],
    shades: [
      ['ROSE-01', 'Rosewood', '#A84F58'],
      ['NUDE-02', 'Soft Nude', '#B87869'],
      ['BERRY-03', 'Berry Mood', '#783E52']
    ],
    ingredients: ['Sáp ong', 'Sáp candelilla', 'Dầu thầu dầu', 'Vitamin E']
  },
  {
    name: 'Kem nền Lụa mỏng nhẹ',
    slug: 'kem-nen-lua-mong-nhe',
    category: BASE,
    brand: LUA,
    description: 'Kem nền kết cấu lỏng, che phủ vừa phải và để lộ kết cấu da tự nhiên.',
    usageInstructions: 'Chấm năm điểm trên mặt rồi tán từ giữa ra ngoài bằng mút ẩm.',
    price: '450000',
    tryOnType: 'FOUNDATION',
    finish: 'SATIN',
    coverage: '0.55',
    skuPrefix: 'KNL',
    sizes: [{ label: '15 ml', price: '260000', stock: 25 }, { label: '30 ml', stock: 40 }],
    shades: [
      ['N10', 'Ngà', '#EBCDB4'],
      ['N20', 'Be tự nhiên', '#D9B393'],
      ['N30', 'Mật ong', '#BF9069'],
      ['N40', 'Quế', '#8F6141']
    ],
    ingredients: ['Nước', 'Glycerin', 'Titanium dioxide', 'Iron oxides', 'Niacinamide']
  },
  {
    name: 'Phấn mắt Hoàng hôn',
    slug: 'phan-mat-hoang-hon',
    category: EYES,
    brand: MAI,
    description: 'Phấn mắt đơn sắc tông ấm, hạt mịn và dễ tán.',
    usageInstructions: 'Dùng cọ mềm tán lớp mỏng lên bầu mắt, thêm lớp ở đuôi mắt để tạo chiều sâu.',
    price: '190000',
    tryOnType: 'EYESHADOW',
    finish: 'SHIMMER',
    coverage: '0.60',
    skuPrefix: 'PMH',
    sizes: [{ label: '2 g', stock: 30 }],
    shades: [
      ['S01', 'Cát hồng', '#C99A8B'],
      ['S02', 'Đồng', '#9C6246'],
      ['S03', 'Nâu khói', '#5B4038']
    ],
    ingredients: ['Talc', 'Mica', 'Iron oxides', 'Dimethicone']
  },
  {
    name: 'Má hồng kem Nắng sớm',
    slug: 'ma-hong-kem-nang-som',
    category: CHEEKS,
    brand: LUA,
    description: 'Má hồng dạng kem, tan vào da và cho màu ửng nhẹ.',
    usageInstructions: 'Chấm hai điểm lên gò má rồi dùng đầu ngón tay tán về phía thái dương.',
    price: '280000',
    tryOnType: 'BLUSH',
    isFeatured: true,
    finish: 'SATIN',
    coverage: '0.45',
    skuPrefix: 'MHK',
    sizes: [{ label: '5 g', stock: 35 }],
    shades: [
      ['C01', 'Đào', '#E39A86'],
      ['C02', 'Hồng phấn', '#D98A93'],
      ['C03', 'Mận nhạt', '#B4646F']
    ],
    ingredients: ['Dầu jojoba', 'Sáp carnauba', 'Mica', 'Vitamin E']
  },
  {
    name: 'Son bóng Sương mai',
    slug: 'son-bong-suong-mai',
    category: LIPS,
    brand: LUA,
    description: 'Son bóng không dính, phủ lớp màu trong và độ bóng ướt.',
    usageInstructions: 'Thoa trực tiếp lên môi, hoặc phủ lên son lì để tăng độ bóng.',
    price: '240000',
    tryOnType: 'LIPSTICK',
    isFeatured: true,
    finish: 'GLOSS',
    coverage: '0.45',
    skuPrefix: 'SBS',
    sizes: [{ label: '4 ml', stock: 60 }],
    shades: [
      ['G01', 'Hồng trà', '#C9737B'],
      ['G02', 'Cam đất', '#C2664A'],
      ['G03', 'Đỏ anh đào', '#A92F3D'],
      ['G04', 'Nâu caramel', '#9A5B45']
    ],
    ingredients: ['Polyisobutene', 'Dầu jojoba', 'Mica', 'Vitamin E']
  },
  {
    name: 'Son satin Phố cổ',
    slug: 'son-satin-pho-co',
    category: LIPS,
    brand: MAI,
    description: 'Son satin mềm môi với các tông đỏ và nâu ấm.',
    usageInstructions: 'Tô viền môi trước, sau đó phủ kín lòng môi. Chặm nhẹ bằng giấy để giữ màu lâu hơn.',
    price: '350000',
    tryOnType: 'LIPSTICK',
    isFeatured: true,
    finish: 'SATIN',
    coverage: '0.75',
    skuPrefix: 'SPC',
    sizes: [{ label: '3.5 g', stock: 45 }],
    shades: [
      ['P01', 'Đỏ gạch', '#A63E32'],
      ['P02', 'Đỏ cờ', '#B3202C'],
      ['P03', 'Nâu gốm', '#8A4A3A'],
      ['P04', 'Hồng đất', '#B5655F'],
      ['P05', 'Mận chín', '#6B2B3E']
    ],
    ingredients: ['Dầu thầu dầu', 'Bơ hạt mỡ', 'Sáp candelilla', 'Vitamin E']
  }
];
