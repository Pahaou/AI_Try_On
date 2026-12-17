const MAX_PREVIEW_SIDE = 1600;

export function drawImageData(canvas: HTMLCanvasElement, image: ImageData) {
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
}

export function drawPreview(canvas: HTMLCanvasElement, photo: ImageBitmap) {
  const scale = Math.min(1, MAX_PREVIEW_SIDE / Math.max(photo.width, photo.height));
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  canvas.getContext('2d')!.drawImage(photo, 0, 0, canvas.width, canvas.height);
}

/** Ném lỗi nếu trình duyệt không mã hóa được. Ảnh mới không mang theo vị trí chụp hay dữ liệu EXIF khác. */
export async function toJpeg(image: ImageData) {
  const canvas = document.createElement('canvas');
  drawImageData(canvas, image);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
  if (!blob) throw new Error('Không tạo được ảnh JPEG');
  return blob;
}

/** Lưu ảnh thành tệp JPEG trên máy người dùng. */
export async function downloadJpeg(image: ImageData, fileName: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await toJpeg(image));
  link.download = fileName;
  link.click();
  // Safari đọc URL sau khi click trả về, nên chưa được thu hồi ngay
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
