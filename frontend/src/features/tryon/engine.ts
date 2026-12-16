import type { TryOnEngine } from '@beauty-tryon/ai-engine';

let engine: Promise<TryOnEngine> | undefined;

/** Model nặng nên chỉ tải khi người dùng bắt đầu thử, rồi dùng lại. Tải lỗi thì lần gọi sau tải lại. */
export function loadEngine() {
  engine ??= import('@beauty-tryon/ai-engine')
    .then((module) => module.createTryOnEngine('/mediapipe'))
    .catch((error) => {
      engine = undefined;
      throw error;
    });
  return engine;
}
