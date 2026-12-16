import { Camera, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { StudioErrorCode } from './messages';

type Props = {
  onCapture: (photo: ImageBitmap) => void;
  onError: (code: StudioErrorCode) => void;
  onClose: () => void;
};

export function CameraView({ onCapture, onError, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const reportError = useRef(onError);
  reportError.current = onError;

  useEffect(() => {
    let stream: MediaStream | undefined;
    let closed = false;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());

    async function open() {
      try {
        // mediaDevices không tồn tại khi trang không chạy trên HTTPS hoặc localhost
        if (!navigator.mediaDevices) throw new Error('Camera cần HTTPS');
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }
        });
        if (closed) stop();
        else video.current!.srcObject = stream;
      } catch (error) {
        const denied = error instanceof DOMException && error.name === 'NotAllowedError';
        if (!closed) reportError.current(denied ? 'CAMERA_DENIED' : 'CAMERA_UNAVAILABLE');
      }
    }
    open();
    return () => {
      closed = true;
      stop();
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-4 p-4">
      <div className="relative">
        {/* Chỉ lật gương phần hiển thị, ảnh chụp giữ đúng chiều */}
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          onLoadedData={() => setReady(true)}
          className="block max-h-[60vh] max-w-full -scale-x-100"
          aria-label="Hình ảnh từ camera"
        />
        {ready && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 aspect-[3/4] h-4/5 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-2 border-white"
          />
        )}
      </div>
      <p className="text-center text-sm">
        {ready ? 'Đưa khuôn mặt vào khung, nhìn thẳng và giữ máy chắc.' : 'Đang mở camera. Hãy cho phép khi trình duyệt hỏi.'}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          className="button primary"
          disabled={!ready}
          onClick={async () => onCapture(await createImageBitmap(video.current!))}
        >
          <Camera size={18} aria-hidden="true" /> Chụp ảnh
        </button>
        <button type="button" className="button secondary" onClick={onClose}>
          <X size={18} aria-hidden="true" /> Tắt camera
        </button>
      </div>
    </div>
  );
}
