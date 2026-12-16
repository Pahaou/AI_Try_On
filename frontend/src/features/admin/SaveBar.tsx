import { FormError } from '../../components/Field';

type Props = { label: string; form: { submitting: boolean; error: string }; saved?: boolean };

export const SaveBar = ({ label, form, saved }: Props) => (
  <>
    <FormError message={form.error} />
    <div className="flex flex-wrap items-center gap-4">
      <button type="submit" className="button primary" disabled={form.submitting}>{form.submitting ? 'Đang lưu' : label}</button>
      <p role="status" className="text-sm">{saved && !form.submitting && !form.error && 'Đã lưu.'}</p>
    </div>
  </>
);
