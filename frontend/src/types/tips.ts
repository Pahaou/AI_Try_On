type TipBase = { id: string; title: string; slug: string; createdAt: string; imageUrl: string | null };

export type TipSummary = TipBase & { excerpt: string };
export type Tip = TipBase & { kind: 'ARTICLE' | 'COMMUNITY'; body: string };
export type TipList = { items: TipSummary[]; page: number; limit: number; total: number };
