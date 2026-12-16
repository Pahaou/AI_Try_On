import type { MakeupType } from '@beauty-tryon/ai-engine';
import type { Shade } from '../../types/catalog';
import { TRY_ON_TYPE, type TryOnProduct } from '../../utils/tryon';

type Props = { products: TryOnProduct[]; selected: MakeupType; onSelect: (shade: Shade) => void };

/** Chọn loại thì chuyển sang màu đầu tiên của loại đó. Chỉ hiện loại đang có sản phẩm. */
export function TypePicker({ products, selected, onSelect }: Props) {
  const types = (Object.keys(TRY_ON_TYPE) as MakeupType[]).flatMap((type) => {
    const product = products.find(({ tryOnType }) => tryOnType === type);
    return product ? [{ type, shade: product.shades[0] }] : [];
  });
  if (types.length < 2) return null;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-sm">Loại trang điểm</legend>
      <div className="flex border border-line">
        {types.map(({ type, shade }) => (
          <label
            key={type}
            className="relative flex min-h-11 flex-auto cursor-pointer items-center justify-center px-1 text-center text-sm outline-2 outline-offset-2 outline-brown has-[:checked]:bg-brown has-[:checked]:text-white has-[:focus-visible]:z-[1] has-[:focus-visible]:outline"
          >
            <input
              type="radio"
              name="makeup-type"
              className="sr-only"
              checked={type === selected}
              onChange={() => onSelect(shade)}
            />
            {TRY_ON_TYPE[type]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
