import type { ShadeFinish } from '@beauty-tryon/ai-engine';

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
  description: string;
  price: string;
  brand: { name: string };
  shades: Shade[];
};
