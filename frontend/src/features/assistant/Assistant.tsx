import { MessageCircle, Send, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { FormError } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import { api } from '../../services/api';
import type { Product } from '../../types/catalog';
import { SuggestedProduct } from './SuggestedProduct';

type Message = { role: 'user' | 'assistant'; content: string; products?: Product[] };

const EXAMPLES = ['Son nào hợp để đi làm hằng ngày?', 'Đánh phấn mắt cho người mới bắt đầu thế nào?', 'Có sản phẩm nào dưới 300.000 ₫?'];
/** Máy chủ nhận tối đa 20 tin; cuộc trò chuyện dài hơn thì trợ lý chỉ nhớ phần gần nhất. */
const MAX_SENT = 20;

/** Khung tư vấn ở góc màn hình. Hội thoại chỉ nằm trong bộ nhớ trang, tải lại là mất. */
export function Assistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState('');
  const titleId = useId();
  const noteId = useId();
  const openButton = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  const { submitting, error, onSubmit } = useSubmit(async (fields, form) => {
    const content = fields.content.trim();
    if (!content) return;
    const conversation: Message[] = [...messages, { role: 'user', content }];
    setPending(content);
    // Nút vừa bấm sẽ bị khóa hoặc biến mất; mất tiêu điểm thì Esc không còn đóng được khung
    input.current!.focus();
    try {
      const { data } = await api.post<{ reply: string; products: Product[] }>('/assistant/messages', {
        messages: conversation.slice(-MAX_SENT).map(({ role, content }) => ({ role, content }))
      });
      setMessages([...conversation, { role: 'assistant', content: data.reply, products: data.products }]);
      // Chỉ xóa ô nhập khi đã có câu trả lời, để lỗi thì gửi lại được ngay
      form.reset();
    } finally {
      setPending('');
    }
  });

  useEffect(() => {
    if (open) input.current!.focus();
  }, [open]);
  useEffect(() => {
    // Đưa câu hỏi mới nhất lên đầu khung, để đọc câu trả lời dài từ đầu
    const question = [...(log.current?.querySelectorAll<HTMLElement>('[data-question]') ?? [])].at(-1);
    if (question) log.current!.scrollTop = question.offsetTop - log.current!.offsetTop - 16;
  }, [open, messages, pending]);

  function close() {
    setOpen(false);
    // Nút mở chỉ hiện lại sau lần render kế tiếp
    requestAnimationFrame(() => openButton.current?.focus());
  }

  if (!open) {
    return (
      <button
        ref={openButton}
        type="button"
        onClick={() => setOpen(true)}
        className="button primary fixed bottom-4 right-4 z-20 shadow-md"
      >
        <MessageCircle size={20} aria-hidden="true" />
        Tư vấn
      </button>
    );
  }

  return (
    <section
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={(event) => event.key === 'Escape' && close()}
      className="fixed inset-x-0 bottom-0 z-20 flex h-[85dvh] flex-col border border-line bg-cream shadow-lg sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[min(38rem,calc(100dvh-2rem))] sm:w-96"
    >
      <header className="flex items-center justify-between border-b border-line pl-4">
        <h2 id={titleId} className="font-display text-xl">Trợ lý làm đẹp</h2>
        <button type="button" onClick={close} aria-label="Đóng khung tư vấn" className="flex h-12 w-12 items-center justify-center">
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div ref={log} role="log" aria-label="Hội thoại" tabIndex={0} className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 text-sm">
        {messages.length === 0 && !pending && (
          <>
            <p>Hỏi về sản phẩm, màu sắc hoặc cách dùng. Trợ lý chỉ gợi ý sản phẩm đang bán tại cửa hàng.</p>
            <ul className="border-t border-line">
              {EXAMPLES.map((example) => (
                <li key={example} className="border-b border-line">
                  <button
                    type="button"
                    className="min-h-11 w-full py-2 text-left underline-offset-4 hover:underline"
                    onClick={() => {
                      input.current!.value = example;
                      input.current!.form!.requestSubmit();
                    }}
                  >
                    {example}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {messages.map(({ role, content, products = [] }, index) =>
          role === 'user' ? (
            <Question key={index} content={content} />
          ) : (
            <div key={index}>
              <p className="whitespace-pre-line break-words leading-relaxed"><span className="sr-only">Trợ lý: </span>{content}</p>
              {products.length > 0 && (
                <ul aria-label="Sản phẩm gợi ý" className="mt-3 border-t border-line">
                  {products.map((product) => <SuggestedProduct key={product.id} product={product} onOpen={() => setOpen(false)} />)}
                </ul>
              )}
            </div>
          )
        )}
        {pending && <><Question content={pending} /><p className="text-muted">Trợ lý đang trả lời…</p></>}
      </div>

      <form onSubmit={onSubmit} className="space-y-2 border-t border-line p-4">
        <FormError message={error} />
        <div className="flex gap-2">
          <input
            ref={input}
            name="content"
            required
            maxLength={500}
            autoComplete="off"
            readOnly={submitting}
            aria-label="Câu hỏi của bạn"
            aria-describedby={noteId}
            placeholder="Nhập câu hỏi"
            className="field"
          />
          <button disabled={submitting} aria-label="Gửi câu hỏi" className="button primary shrink-0 px-3">
            <Send size={20} aria-hidden="true" />
          </button>
        </div>
        <p id={noteId} className="text-xs leading-relaxed text-muted">
          Dành cho người từ 18 tuổi. Câu hỏi được gửi tới Google Gemini và Google có thể dùng để cải thiện sản phẩm, nên đừng nhập
          thông tin cá nhân. Câu trả lời do AI tạo, có thể sai và không thay lời khuyên của bác sĩ.
        </p>
      </form>
    </section>
  );
}

const Question = ({ content }: { content: string }) => (
  <p data-question className="ml-auto w-fit max-w-[85%] break-words bg-nude px-3 py-2"><span className="sr-only">Bạn: </span>{content}</p>
);
