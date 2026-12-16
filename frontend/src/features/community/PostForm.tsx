import { Field, FormError, TextAreaField } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import { api } from '../../services/api';
import type { CommunityPost } from '../../types/community';

type Props = { post?: CommunityPost; onSaved: (id: string) => void; onCancel: () => void };

export function PostForm({ post, onSaved, onCancel }: Props) {
  const form = useSubmit(async ({ title, body }) => {
    if (post) await api.patch(`/posts/${post.id}`, { title, body });
    onSaved(post?.id ?? (await api.post<{ id: string }>('/posts', { title, body })).data.id);
  });
  return (
    <form onSubmit={form.onSubmit} aria-label={post ? 'Sửa bài' : 'Viết bài'} className="flex max-w-2xl flex-col gap-4 bg-beige p-5">
      <p className="text-sm">
        {post ? 'Bài đã sửa sẽ được duyệt lại trước khi hiện công khai.' : 'Bài được duyệt trước khi hiện công khai, kèm tên hiển thị của bạn.'}
      </p>
      <Field label="Tiêu đề (không bắt buộc)" name="title" required={false} maxLength={200} defaultValue={post?.title ?? ''} />
      <TextAreaField label="Nội dung" name="body" required rows={8} maxLength={5000} defaultValue={post?.body} />
      <FormError message={form.error} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="button primary" disabled={form.submitting}>{post ? 'Lưu thay đổi' : 'Gửi bài'}</button>
        <button type="button" className="button secondary" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}
