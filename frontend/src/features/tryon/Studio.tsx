import type { MakeupLayer } from '@beauty-tryon/ai-engine';
import { Bookmark, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShadePicker } from '../../components/ShadePicker';
import { saveInput, saveResult } from '../../services/tryon';
import { useAuth } from '../../stores/auth';
import type { Shade } from '../../types/catalog';
import { formatPrice } from '../../utils/format';
import { tryOnPath, type TryOnProduct } from '../../utils/tryon';
import { downloadJpeg, toJpeg } from './canvas';
import { PhotoStage } from './PhotoStage';
import { SaveDialog } from './SaveDialog';
import { TypePicker } from './TypePicker';
import { useTryOn } from './useTryOn';

type Props = { products: TryOnProduct[]; product: TryOnProduct; shade: Shade; onSelect: (shade: Shade) => void };

export function Studio({ products, product, shade, onSelect }: Props) {
  const tryOn = useTryOn(shade.id);
  const { stage } = tryOn;
  const type = product.tryOnType;
  const sameType = products.filter(({ tryOnType }) => tryOnType === type);
  const [intensity, setIntensity] = useState(80);
  const [downloadFailed, setDownloadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const user = useAuth((state) => state.user);
  const layer = useMemo<MakeupLayer>(
    () => ({
      type,
      hexColor: shade.hexColor,
      finish: shade.finish,
      coverage: shade.coverage,
      intensity: intensity / 100
    }),
    [type, shade, intensity]
  );

  async function download() {
    if (stage.step !== 'ready') return;
    try {
      await downloadJpeg(stage.engine.render(stage.analysis, layer), `thu-mau-${shade.code.toLowerCase()}.jpg`);
      setDownloadFailed(false);
    } catch (error) {
      console.error(error);
      setDownloadFailed(true);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
      <PhotoStage tryOn={tryOn} layer={layer} shadeName={shade.name} />

      <section aria-label="Sản phẩm và màu" className="flex min-w-0 flex-col gap-6">
        <TypePicker products={products} selected={type} onSelect={onSelect} />
        <div>
          <p className="text-sm text-muted">{product.brand.name}</p>
          {sameType.length > 1 ? (
            <select
              aria-label="Sản phẩm"
              className="my-2 min-h-11 w-full border border-line bg-white px-3"
              value={product.id}
              onChange={(event) => onSelect(sameType.find(({ id }) => id === event.target.value)!.shades[0])}
            >
              {sameType.map(({ id, name }) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          ) : (
            <h2 className="font-display text-2xl">{product.name}</h2>
          )}
          <p>{formatPrice(product.price)}</p>
        </div>

        <ShadePicker shades={product.shades} selected={shade} onSelect={onSelect} />

        <div>
          <label htmlFor="intensity" className="flex justify-between text-sm">
            Độ đậm <span className="tabular-nums">{intensity}%</span>
          </label>
          <input
            id="intensity"
            type="range"
            min={0}
            max={100}
            value={intensity}
            onChange={(event) => setIntensity(Number(event.target.value))}
            className="m-0 h-11 w-full accent-rose"
          />
        </div>

        <button type="button" className="button primary" disabled={stage.step !== 'ready'} onClick={download}>
          <Download size={18} aria-hidden="true" /> Tải ảnh về
        </button>
        {downloadFailed && <p role="alert">Không tạo được ảnh để tải về. Hãy thử lại.</p>}
        {user ? (
          <button type="button" className="button secondary" disabled={stage.step !== 'ready'} onClick={() => setSaving(true)}>
            <Bookmark size={18} aria-hidden="true" /> Lưu vào tài khoản
          </button>
        ) : (
          <p className="text-sm">
            <Link to="/login" state={{ from: tryOnPath(shade.id) }} className="text-link">Đăng nhập</Link> để lưu ảnh vào tài khoản. Bạn sẽ cần
            chọn lại ảnh sau khi đăng nhập.
          </p>
        )}
        {saving && stage.step === 'ready' && (
          <SaveDialog
            onClose={() => setSaving(false)}
            saveResult={async () => {
              await saveResult(await tryOn.sessionId(), await toJpeg(stage.engine.render(stage.analysis, layer)), layer.intensity);
            }}
            saveInput={async () => {
              await saveInput(await tryOn.sessionId(), await toJpeg(stage.analysis.image));
            }}
          />
        )}
        <p className="text-sm text-muted">
          Màu thực tế có thể khác do màn hình và ánh sáng.
          {type === 'FOUNDATION' && ' Ảnh thử chỉ để tham khảo, hãy thử trực tiếp trên da để chọn đúng tông nền.'}
        </p>
      </section>
    </div>
  );
}
