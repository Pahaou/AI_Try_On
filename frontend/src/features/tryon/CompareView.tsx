import type { Analysis, LipstickLayer, TryOnEngine } from '@beauty-tryon/ai-engine';
import { MoveHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { drawImageData } from './canvas';

type Props = { engine: TryOnEngine; analysis: Analysis; layer: LipstickLayer; label: string };

const TAG = 'pointer-events-none absolute top-3 bg-white px-2 py-1 text-sm';

export function CompareView({ engine, analysis, layer, label }: Props) {
  const before = useRef<HTMLCanvasElement>(null);
  const after = useRef<HTMLCanvasElement>(null);
  const [position, setPosition] = useState(50);

  useEffect(() => drawImageData(before.current!, analysis.image), [analysis]);
  useEffect(() => drawImageData(after.current!, engine.render(analysis, layer)), [engine, analysis, layer]);

  return (
    <div className="relative">
      <canvas ref={before} role="img" aria-label="Ảnh gốc" className="block max-h-[70vh] max-w-full" />
      <canvas
        ref={after}
        role="img"
        aria-label={label}
        className="absolute inset-0 h-full w-full"
        style={{ clipPath: `inset(0 0 0 ${position}%)` }}
      />
      {/* Nhãn biến mất khi phần ảnh của nó đã bị che gần hết */}
      {position > 20 && <span aria-hidden="true" className={`${TAG} left-3`}>Trước</span>}
      {position < 80 && <span aria-hidden="true" className={`${TAG} right-3`}>Sau</span>}
      <input
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        aria-label="So sánh trước và sau"
        aria-valuetext={`Ảnh gốc chiếm ${position}% bên trái`}
        className="compare-range absolute inset-0 m-0 h-full w-full"
      />
      <span
        aria-hidden="true"
        className="compare-handle pointer-events-none absolute inset-y-0 flex w-0.5 -translate-x-1/2 items-center justify-center bg-white"
        style={{ left: `${position}%` }}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-brown">
          <MoveHorizontal size={18} />
        </span>
      </span>
    </div>
  );
}
