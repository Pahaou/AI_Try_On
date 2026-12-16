import { Check } from 'lucide-react';
import type { Shade } from '../../types/catalog';

const FINISH_LABELS: Record<Shade['finish'], string> = { MATTE: 'lì', SATIN: 'satin', GLOSS: 'bóng', SHIMMER: 'nhũ' };

type Props = { shades: Shade[]; selected: Shade; onSelect: (shade: Shade) => void };

export function ShadePicker({ shades, selected, onSelect }: Props) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-sm">
        Màu son: <strong className="font-semibold">{selected.name}</strong>, chất son {FINISH_LABELS[selected.finish]}
      </legend>
      {/* Mobile cuộn ngang, desktop xuống hàng. Phần đệm để viền chọn không bị cắt. */}
      <div className="-m-2 flex gap-4 overflow-x-auto p-2 lg:flex-wrap">
        {shades.map((shade) => (
          <label key={shade.id} className="relative w-16 shrink-0 cursor-pointer text-center text-sm leading-tight">
            <input
              type="radio"
              name="shade"
              className="peer sr-only"
              checked={shade.id === selected.id}
              onChange={() => onSelect(shade)}
            />
            <span
              className="mb-2 flex h-12 items-center justify-center outline-2 outline-offset-2 outline-brown peer-checked:outline peer-focus-visible:outline-4"
              style={{ backgroundColor: shade.hexColor }}
            >
              {shade.id === selected.id && (
                <span className="rounded-full bg-brown p-1 text-white">
                  <Check size={14} aria-hidden="true" />
                </span>
              )}
            </span>
            {shade.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
