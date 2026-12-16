import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { assertUsable } from './face-detection/quality';
import { blushMask, BLUSH } from './blush-tryon/blush';
import { eyeshadowMask, EYESHADOW } from './eyeshadow-tryon/eyeshadow';
import { foundationMask, FOUNDATION } from './foundation-tryon/foundation';
import { LIPSTICK } from './lipstick-tryon/lipstick';
import { lipMask } from './segmentation/lips';
import { skinMask } from './segmentation/skin';
import { TryOnError, type MakeupType, type Point, type TryOnEngine } from './types';
import { estimateLighting } from './utils/lighting';
import { applyPigment, type Pigment } from './utils/pigment';

const MAX_SIDE = 1600;
const CROP_SIDE = 640;
const PIGMENTS: Record<MakeupType, Pigment> = { LIPSTICK, BLUSH, EYESHADOW, FOUNDATION };

/** `assetsUrl` là nơi phục vụ kết quả của scripts/fetch-models.mjs, ví dụ "/mediapipe". */
export async function createTryOnEngine(assetsUrl: string): Promise<TryOnEngine> {
  let landmarker: FaceLandmarker;
  try {
    landmarker = await FaceLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(`${assetsUrl}/wasm`), {
      baseOptions: { modelAssetPath: `${assetsUrl}/face_landmarker.task` },
      runningMode: 'IMAGE',
      numFaces: 2,
      // 0,5 mặc định nhận nhầm kính mũ phi hành gia thành khuôn mặt thứ hai
      minFaceDetectionConfidence: 0.6,
      outputFacialTransformationMatrixes: true
    });
  } catch (cause) {
    throw new TryOnError('MODEL_LOAD_FAILED', { cause });
  }

  /** Nhận diện lại trên ảnh cắt sát mặt từ ảnh gốc: viền môi chính xác hơn khi mặt nhỏ hoặc nghiêng. */
  function refine(source: CanvasImageSource, scale: number, face: Point[]): Point[] {
    const xs = face.map((point) => point.x);
    const ys = face.map((point) => point.y);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const side = Math.max(right - left, bottom - top) * 1.8;
    const x0 = (left + right - side) / 2;
    const y0 = (top + bottom - side) / 2;
    const crop = document.createElement('canvas');
    crop.width = crop.height = CROP_SIDE;
    const context = crop.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, x0 / scale, y0 / scale, side / scale, side / scale, 0, 0, CROP_SIDE, CROP_SIDE);
    const [refined] = landmarker.detect(crop).faceLandmarks;
    return refined ? refined.map(({ x, y }) => ({ x: x0 + x * side, y: y0 + y * side })) : face;
  }

  return {
    async analyze(source) {
      const [sourceWidth, sourceHeight] =
        source instanceof HTMLVideoElement
          ? [source.videoWidth, source.videoHeight]
          : [source.width, source.height];
      const scale = Math.min(1, MAX_SIDE / Math.max(sourceWidth, sourceHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(sourceWidth * scale);
      canvas.height = Math.round(sourceHeight * scale);
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      // Ảnh PNG trong suốt được đặt trên nền trắng
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = 'high';
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);

      const { faceLandmarks, facialTransformationMatrixes } = landmarker.detect(image);
      const faces = faceLandmarks.map((face) =>
        face.map(({ x, y }) => ({ x: x * image.width, y: y * image.height }))
      );
      assertUsable(image, faces, facialTransformationMatrixes[0]?.data);

      const face = refine(source, scale, faces[0]);
      const skin = skinMask(image, face);
      return {
        image,
        masks: {
          LIPSTICK: lipMask(face, image.width, image.height),
          BLUSH: blushMask(face, skin, image),
          EYESHADOW: eyeshadowMask(face, skin, image),
          FOUNDATION: foundationMask(face, skin, image)
        },
        lighting: estimateLighting(image, face)
      };
    },

    render({ image, masks, lighting }, layer) {
      const output = new ImageData(new Uint8ClampedArray(image.data), image.width, image.height);
      applyPigment(output.data, image.width, masks[layer.type], lighting, layer, PIGMENTS[layer.type]);
      return output;
    },

    dispose: () => landmarker.close()
  };
}
