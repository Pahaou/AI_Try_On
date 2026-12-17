import { useEffect, useId, useRef, type ReactNode } from 'react';

type Props = { title: string; onClose: () => void; children: (close: () => void) => ReactNode };

/** Hộp thoại đang mở. Chỉ render khi cần, đóng thì gọi onClose. */
export function Dialog({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  // showModal giữ tiêu điểm trong hộp, nhận phím Esc và trả tiêu điểm về nút khi đóng
  useEffect(() => dialog.current!.showModal(), []);
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby={id}
      className="m-auto w-[calc(100%-2.5rem)] max-w-md bg-cream p-6 text-brown backdrop:bg-brown/60"
    >
      <h2 id={id} className="mb-5 break-words font-display text-2xl">{title}</h2>
      {children(() => dialog.current!.close())}
    </dialog>
  );
}
