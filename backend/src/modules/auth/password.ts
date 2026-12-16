import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);

// Mức OWASP khuyến nghị, dùng 32 MB mỗi lần băm
const [N, r, p] = [2 ** 15, 8, 3];
const KEY_LENGTH = 32;
const MAX_MEMORY = 64 * 1024 * 1024;

/** Tham số được lưu cùng hash, để tăng độ khó sau này mà không làm hỏng mật khẩu cũ. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, KEY_LENGTH, { N, r, p, maxmem: MAX_MEMORY });
  return ['scrypt', N, r, p, salt.toString('base64'), key.toString('base64')].join('$');
}

// Băm với một hash giả khi email không tồn tại, để thời gian trả lời không tiết lộ điều đó
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

export async function verifyPassword(password: string, stored?: string) {
  const [, cost, blockSize, parallelism, salt, hash] = (stored || (await dummyHash)).split('$');
  const expected = Buffer.from(hash, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(cost),
    r: Number(blockSize),
    p: Number(parallelism),
    maxmem: MAX_MEMORY
  });
  return timingSafeEqual(actual, expected) && Boolean(stored);
}
