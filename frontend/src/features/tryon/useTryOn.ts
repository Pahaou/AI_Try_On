import type { Analysis, TryOnEngine, TryOnErrorCode } from '@beauty-tryon/ai-engine';
import { useEffect, useRef, useState } from 'react';
import { startSession, type PhotoSource } from '../../services/tryon';
import { loadEngine } from './engine';
import type { StudioErrorCode } from './messages';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
/** Lướt nhanh qua nhiều màu không tính là đã thử từng màu. */
const TRIED_AFTER_MS = 1000;

type Photo = { bitmap: ImageBitmap; source: PhotoSource };

export type Stage =
  | { step: 'start' }
  | { step: 'camera' }
  | { step: 'working'; label: string; photo: Photo }
  | { step: 'ready'; engine: TryOnEngine; analysis: Analysis; source: PhotoSource }
  | { step: 'failed'; code: StudioErrorCode; photo?: Photo };

function toErrorCode(error: unknown): StudioErrorCode {
  // Không dùng instanceof TryOnError, vì import lớp này sẽ kéo cả engine vào gói tải đầu trang
  if (error instanceof Error && error.name === 'TryOnError') return (error as Error & { code: TryOnErrorCode }).code;
  console.error(error);
  return 'UNKNOWN';
}

/** Chờ trình duyệt vẽ xong trạng thái mới, vì bước phân tích chiếm luồng chính. */
const nextPaint = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

export function useTryOn(shadeId: string) {
  const [stage, setStage] = useState<Stage>({ step: 'start' });
  // Mỗi thao tác mới tăng số này, để kết quả về muộn của thao tác cũ bị bỏ qua
  const run = useRef(0);
  /** Id phiên của từng màu đã thử trên ảnh hiện tại. */
  const sessions = useRef(new Map<string, Promise<string>>());

  useEffect(() => () => void run.current++, []);

  async function analyze(photo: Photo) {
    const current = ++run.current;
    const isCurrent = () => current === run.current;
    const metadata = { source: photo.source };
    const finish = startSession(shadeId);
    sessions.current = new Map();
    try {
      setStage({ step: 'working', label: 'Đang tải bộ nhận diện khuôn mặt. Lần đầu có thể mất một lúc.', photo });
      const engine = await loadEngine();
      if (isCurrent()) setStage({ step: 'working', label: 'Đang tìm khuôn mặt.', photo });
      await nextPaint();
      const start = performance.now();
      const analysis = await engine.analyze(photo.bitmap);
      const session = finish({ status: 'SUCCEEDED', durationMs: Math.round(performance.now() - start), metadata });
      if (!isCurrent()) return;
      sessions.current.set(shadeId, session);
      setStage({ step: 'ready', engine, analysis, source: photo.source });
    } catch (error) {
      const code = toErrorCode(error);
      finish({ status: 'FAILED', errorCode: code, metadata });
      if (isCurrent()) setStage({ step: 'failed', code, photo });
    }
  }

  function show(next: Stage) {
    run.current++;
    setStage(next);
  }

  async function openFile(file: File) {
    if (!ACCEPTED_TYPES.includes(file.type)) return show({ step: 'failed', code: 'INVALID_IMAGE' });
    if (file.size > MAX_FILE_SIZE) return show({ step: 'failed', code: 'FILE_TOO_LARGE' });
    const current = ++run.current;
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (current !== run.current) return;
    if (!bitmap) return show({ step: 'failed', code: 'INVALID_IMAGE' });
    await analyze({ bitmap, source: 'UPLOAD' });
  }

  // Không có durationMs vì ảnh không phải phân tích lại
  function recordShade(source: PhotoSource) {
    const session = startSession(shadeId)({ status: 'SUCCEEDED', metadata: { source } });
    sessions.current.set(shadeId, session);
    return session;
  }

  // Ghi nhận các màu được xem thêm trên cùng một ảnh
  const source = stage.step === 'ready' ? stage.source : null;
  useEffect(() => {
    if (!source || sessions.current.has(shadeId)) return;
    const timer = setTimeout(() => {
      if (!sessions.current.has(shadeId)) recordShade(source);
    }, TRIED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [source, shadeId]);

  return {
    stage,
    openFile,
    openCamera() {
      // Tải trước trong lúc người dùng căn mặt; nếu lỗi thì bước phân tích sẽ tải lại và báo
      loadEngine().catch(() => {});
      show({ step: 'camera' });
    },
    closeCamera: () => show({ step: 'start' }),
    cameraFailed: (code: StudioErrorCode) => show({ step: 'failed', code }),
    capture: (bitmap: ImageBitmap) => analyze({ bitmap, source: 'CAMERA' }),
    retry: analyze,
    /** Id phiên của màu đang chọn, để lưu ảnh vào. Lần ghi nhận trước hỏng thì ghi lại. */
    sessionId: async () => (await sessions.current.get(shadeId)?.catch(() => undefined)) ?? recordShade(source!)
  };
}
