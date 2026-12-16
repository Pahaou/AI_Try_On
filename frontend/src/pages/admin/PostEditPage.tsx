import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SelectField, TextAreaField } from '../../components/Field';
import { ActionButton } from '../../features/admin/ActionButton';
import { POST_STATUS, toOptions } from '../../features/admin/labels';
import { Loaded } from '../../features/admin/Loaded';
import { NameAndSlug } from '../../features/admin/NameAndSlug';
import { SaveBar } from '../../features/admin/SaveBar';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useSubmit } from '../../hooks/useSubmit';
import { api } from '../../services/api';
import type { Post } from '../../types/admin';

export function PostEditPage() {
  const { id } = useParams();
  return (
    <div className="max-w-3xl">
      <Link to="/admin/posts" className="text-link font-normal">Tất cả bài viết</Link>
      {id === 'new' ? <NewPost /> : <ExistingPost key={id} id={id!} />}
    </div>
  );
}

function NewPost() {
  usePageTitle('Viết bài');
  const navigate = useNavigate();
  return (
    <>
      <h1 className="mb-6 mt-2 font-display text-3xl">Viết bài</h1>
      <PostForm
        onSave={async (body) => {
          const { data } = await api.post<{ id: string }>('/admin/posts', body);
          navigate(`/admin/posts/${data.id}`, { replace: true });
        }}
      />
    </>
  );
}

function ExistingPost({ id }: { id: string }) {
  const navigate = useNavigate();
  const request = useApi<Post>(`/admin/posts/${id}`);
  usePageTitle(request.data?.title);
  return (
    <Loaded api={request}>
      {(post) => (
        <>
          <h1 className="mb-6 mt-2 break-words font-display text-3xl">{post.title}</h1>
          {post.status === 'PUBLISHED' && <p className="mb-4"><Link to={`/tips/${post.slug}`} className="text-link">Xem bài đã đăng</Link></p>}
          <PostForm
            post={post}
            onSave={async (body) => {
              await api.patch(`/admin/posts/${id}`, body);
              request.reload();
            }}
          />
          <div className="mt-12 flex border-t border-line pt-6">
            <ActionButton
              label="Xóa bài"
              confirm={`Xóa bài "${post.title}"? Không thể hoàn tác.`}
              action={async () => {
                await api.delete(`/admin/posts/${id}`);
                navigate('/admin/posts', { replace: true });
              }}
            />
          </div>
        </>
      )}
    </Loaded>
  );
}

function PostForm({ post, onSave }: { post?: Post; onSave: (body: object) => Promise<void> }) {
  const [saved, setSaved] = useState(false);
  const form = useSubmit(async (fields) => {
    setSaved(false);
    await onSave(fields);
    setSaved(true);
  });
  return (
    <form onSubmit={form.onSubmit} aria-label="Bài viết" className="flex flex-col gap-5">
      <NameAndSlug label="Tiêu đề" field="title" name={post?.title} slug={post?.slug} maxLength={200} />
      <TextAreaField label="Nội dung" name="body" required rows={16} maxLength={20_000} defaultValue={post?.body} hint="Để một dòng trống giữa các đoạn" />
      <SelectField label="Trạng thái" name="status" defaultValue={post?.status ?? 'PENDING'}>{toOptions(POST_STATUS)}</SelectField>
      <SaveBar label={post ? 'Lưu bài' : 'Tạo bài'} form={form} saved={saved} />
    </form>
  );
}
