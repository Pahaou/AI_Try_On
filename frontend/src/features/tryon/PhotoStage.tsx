import type { MakeupLayer } from '@beauty-tryon/ai-engine';
import { Camera, ImageUp, RotateCcw } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CameraView } from './CameraView';
import { drawPreview } from './canvas';
import { CompareView } from './CompareView';
import { ERROR_MESSAGES } from './messages';
import type { useTryOn } from './useTryOn';

type Props = { tryOn: ReturnType<typeof useTryOn>; layer: MakeupLayer; shadeName: string };

/** Khung ảnh: chọn nguồn, camera, đang xử lý, lỗi, và so sánh trước/sau. */
export function PhotoStage({ tryOn, layer, shadeName }: Props) {
  const { stage } = tryOn;
  const container = useRef<HTMLDivElement>(null);
  const lastStep = useRef(stage.step);

  // Nút vừa bấm biến mất khi đổi bước, nên đưa tiêu điểm về khung ảnh thay vì để mất
  useEffect(() => {
    if (lastStep.current !== stage.step) container.current!.focus({ preventScroll: true });
    lastStep.current = stage.step;
  }, [stage.step]);

  return (
    <section aria-label="Ảnh thử màu" className="min-w-0">
      <div
        ref={container}
        tabIndex={-1}
        className="flex min-h-[22rem] items-center justify-center bg-stage lg:min-h-[34rem]"
      >
        {stage.step === 'start' && (
          <div className="flex max-w-md flex-col items-center gap-6 p-6 text-center">
            <h2 className="font-display text-2xl">Bắt đầu với một bức ảnh</h2>
            <p>Chụp thẳng mặt, đủ sáng, không có gì che mặt.</p>
            <SourceButtons tryOn={tryOn} uploadLabel="Tải ảnh lên" />
            <p className="text-sm text-muted">Ảnh được xử lý ngay trên thiết bị của bạn. Ảnh chỉ được gửi đi khi bạn chọn lưu và đồng ý.</p>
          </div>
        )}
        {stage.step === 'camera' && (
          <CameraView onCapture={tryOn.capture} onError={tryOn.cameraFailed} onClose={tryOn.closeCamera} />
        )}
        {stage.step === 'working' && (
          <div className="flex flex-col items-center gap-4 p-4 text-center">
            <PhotoPreview photo={stage.photo.bitmap} />
            <p>{stage.label}</p>
          </div>
        )}
        {stage.step === 'failed' && (
          <div className="flex flex-col items-center gap-4 p-4 text-center">
            {stage.photo && <PhotoPreview photo={stage.photo.bitmap} />}
            <div role="alert">
              <h2 className="text-lg font-semibold">{ERROR_MESSAGES[stage.code].title}</h2>
              <p>{ERROR_MESSAGES[stage.code].hint}</p>
            </div>
            {stage.photo && (stage.code === 'MODEL_LOAD_FAILED' || stage.code === 'UNKNOWN') && (
              <button type="button" className="button primary" onClick={() => tryOn.retry(stage.photo!)}>
                <RotateCcw size={18} aria-hidden="true" /> Thử lại
              </button>
            )}
            <SourceButtons tryOn={tryOn} uploadLabel="Chọn ảnh khác" />
          </div>
        )}
        {stage.step === 'ready' && (
          <CompareView
            engine={stage.engine}
            analysis={stage.analysis}
            layer={layer}
            label={`Ảnh sau khi thử màu ${shadeName}`}
          />
        )}
      </div>
      {/* Vùng thông báo luôn có mặt để trình đọc màn hình nhận ra thay đổi */}
      <p role="status" className="sr-only">
        {stage.step === 'working' && stage.label}
        {stage.step === 'ready' && 'Đã tô màu lên ảnh.'}
      </p>
      {stage.step === 'ready' && (
        <div className="mt-4">
          <SourceButtons tryOn={tryOn} uploadLabel="Chọn ảnh khác" uploadStyle="secondary" />
        </div>
      )}
    </section>
  );
}

type SourceButtonsProps = { tryOn: Props['tryOn']; uploadLabel: string; uploadStyle?: 'primary' | 'secondary' };

function SourceButtons({ tryOn, uploadLabel, uploadStyle = 'primary' }: SourceButtonsProps) {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      <label
        className={`button ${uploadStyle} relative outline-2 outline-offset-2 outline-brown has-[:focus-visible]:outline`}
      >
        <ImageUp size={18} aria-hidden="true" /> {uploadLabel}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) tryOn.openFile(file);
            // Xóa giá trị để chọn lại cùng một tệp vẫn được nhận
            event.target.value = '';
          }}
        />
      </label>
      <button type="button" className="button secondary" onClick={tryOn.openCamera}>
        <Camera size={18} aria-hidden="true" /> Dùng camera
      </button>
    </div>
  );
}

function PhotoPreview({ photo }: { photo: ImageBitmap }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => drawPreview(canvas.current!, photo), [photo]);
  return <canvas ref={canvas} role="img" aria-label="Ảnh bạn đã chọn" className="block max-h-[55vh] max-w-full" />;
}
