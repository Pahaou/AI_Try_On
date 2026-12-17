import type { MakeupType, ShadeFinish } from '@beauty-tryon/ai-engine';

/** Danh mục hoặc thương hiệu. */
export type Named = { id: string; name: string; slug: string };

export type Category = Named & { imageUrl: string | null };

export type Shade = {
  id: string;
  code: string;
  name: string;
  hexColor: string;
  finish: ShadeFinish;
  coverage: number;
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: string;
  tryOnType: MakeupType | null;
  category: Named;
  brand: Named;
  shades: Shade[];
  images: { id: string; shadeId: string | null; url: string }[];
};

export type ProductDetail = Product & {
  usageInstructions: string | null;
  ingredients: { id: string; name: string }[];
  variants: {
    id: string;
    shadeId: string | null;
    sku: string;
    sizeLabel: string | null;
    price: string;
    inStock: boolean;
  }[];
};

export type ProductList = { items: Product[]; page: number; limit: number; total: number };
