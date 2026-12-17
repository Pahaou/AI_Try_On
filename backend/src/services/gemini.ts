import { setTimeout as wait } from 'node:timers/promises';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/error.js';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
// Model hay quá tải trong chốc lát (503): thử lại một lần, rồi chuyển sang model dự phòng
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const RETRY_MS = 1000;
/** Cho tất cả các lần thử cộng lại */
const TIMEOUT_MS = 30_000;

type Interaction = { status: string; steps?: { type: string; content?: { type: string; text?: string }[] }[] };

const failed = () => new HttpError(502, 'ASSISTANT_FAILED', 'Trợ lý chưa trả lời được. Hãy thử lại hoặc hỏi theo cách khác');

function send(model: string, instruction: string, input: string, schema: object, signal: AbortSignal) {
  return fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      model,
      // Mặc định Google giữ lại hội thoại từ 1 đến 55 ngày
      store: false,
      system_instruction: instruction,
      input,
      response_format: { type: 'text', mime_type: 'application/json', schema },
      generation_config: { thinking_level: 'low', max_output_tokens: 2048 },
      // Mặc định các bộ lọc này đều tắt
      safety_settings: ['hate_speech', 'harassment', 'sexually_explicit', 'dangerous_content'].map((type) => ({
        type,
        threshold: 'block_medium_and_above'
      }))
    }),
    signal
  });
}

async function readJson(response: Response): Promise<unknown> {
  const { status, steps = [] } = (await response.json()) as Interaction;
  if (status !== 'completed') throw new Error(`Gemini dừng ở trạng thái ${status}`);
  const output = steps.filter(({ type }) => type === 'model_output').flatMap(({ content = [] }) => content);
  const text = output.map(({ text = '' }) => text).join('');
  try {
    return JSON.parse(text);
  } catch {
    // Lỗi gốc trích một đoạn câu trả lời, mà hội thoại thì không được ghi lại
    throw new Error('Gemini không trả về JSON');
  }
}

/** Trả JSON theo schema. Nơi gọi vẫn phải kiểm tra lại. https://aistudio.google.com/docs/structured-output */
export async function generateJson(instruction: string, input: string, schema: object): Promise<unknown> {
  if (!env.GEMINI_API_KEY) throw new HttpError(503, 'ASSISTANT_UNAVAILABLE', 'Cửa hàng chưa bật trợ lý tư vấn');
  let status = 0;
  // Hạn mức tính riêng cho từng model, nên hết hạn mức thì chỉ model khác mới giúp được
  let exhausted = '';
  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    for (const model of MODELS) {
      if (model === exhausted) continue;
      if (status === 503) await wait(RETRY_MS, undefined, { signal });
      const response = await send(model, instruction, input, schema, signal);
      if (response.ok) return await readJson(response);
      status = response.status;
      console.error('Gemini từ chối', model, status, (await response.text()).slice(0, 500));
      if (status === 429) exhausted = model;
      else if (status !== 503) break;
    }
  } catch (error) {
    console.error('Không nhận được câu trả lời từ Gemini', error);
    throw failed();
  }
  if (status === 429 || status === 503) {
    throw new HttpError(503, 'ASSISTANT_BUSY', 'Trợ lý đang có nhiều người hỏi. Hãy thử lại sau ít phút');
  }
  throw failed();
}
