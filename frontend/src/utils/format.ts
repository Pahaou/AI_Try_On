export const formatPrice = (price: string) => `${Number(price).toLocaleString('vi-VN')} ₫`;

export const formatDate = (date: string) => new Date(date).toLocaleDateString('vi-VN');
