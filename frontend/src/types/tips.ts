type TipBase = { id: string; title: string; slug: string; createdAt: string };

export type TipSummary = TipBase & { excerpt: string };
export type Tip = TipBase & { body: string };
export type TipList = { items: TipSummary[]; page: number; limit: number; total: number };
