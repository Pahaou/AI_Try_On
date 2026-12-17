type Tried = { product: { name: string; slug: string }; shade: { name: string; hexColor: string } };

/** imageUrl hết hạn sau 5 phút. */
export type SavedResult = Tried & {
  id: string;
  createdAt: string;
  imageUrl: string;
  input: { imageUrl: string; expiresAt: string } | null;
};

export type TryOnSession = Tried & { id: string; createdAt: string; savedCount: number };
