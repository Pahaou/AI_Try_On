export type Point = { x: number; y: number };

export type ShadeFinish = 'MATTE' | 'SATIN' | 'GLOSS' | 'SHIMMER';

export type MakeupType = 'LIPSTICK' | 'BLUSH' | 'EYESHADOW' | 'FOUNDATION';

export type MakeupLayer = {
  type: MakeupType;
  /** #RRGGBB, từ product_shades */
  hexColor: string;
  finish: ShadeFinish;
  /** Độ che phủ của sản phẩm, 0..1, từ product_shades */
  coverage: number;
  /** Cường độ người dùng chọn, 0..1 */
  intensity: number;
};

/** Vùng trang điểm: độ phủ 0..1 của từng pixel trong hình chữ nhật bao quanh. */
export type Mask = { x: number; y: number; width: number; height: number; alpha: Float32Array };

/** Ánh sáng của ảnh so với ảnh chụp trung tính đủ sáng, trong OKLab. */
export type Lighting = { gain: number; castA: number; castB: number };

export type Analysis = { image: ImageData; masks: Record<MakeupType, Mask>; lighting: Lighting };

export type TryOnErrorCode =
  | 'FACE_NOT_FOUND'
  | 'MULTIPLE_FACES'
  | 'FACE_TOO_SMALL'
  | 'POSE_TOO_ANGLED'
  | 'IMAGE_TOO_DARK'
  | 'IMAGE_BLURRY'
  | 'MODEL_LOAD_FAILED';

export class TryOnError extends Error {
  constructor(
    readonly code: TryOnErrorCode,
    options?: ErrorOptions
  ) {
    super(code, options);
    this.name = 'TryOnError';
  }
}

export interface TryOnEngine {
  /** Nhận diện và chuẩn bị vùng trang điểm. Chạy một lần cho mỗi ảnh. Ném TryOnError khi ảnh không dùng được. */
  analyze(source: ImageBitmap | HTMLCanvasElement | HTMLVideoElement): Promise<Analysis>;
  /** Tô màu lên bản sao của ảnh. Gọi lại mỗi khi đổi màu hoặc cường độ. */
  render(analysis: Analysis, layer: MakeupLayer): ImageData;
  dispose(): void;
}
