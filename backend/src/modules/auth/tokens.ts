import { createHash, randomBytes } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import { env } from '../../config/env.js';

const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);

export const signAccessToken = (userId: string) =>
  new SignJWT().setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setIssuedAt().setExpirationTime('15m').sign(secret);

/** Trả id người dùng, hoặc null nếu token sai hay hết hạn. */
export async function readAccessToken(token: string) {
  try {
    return (await jwtVerify(token, secret, { algorithms: ['HS256'] })).payload.sub ?? null;
  } catch {
    return null;
  }
}

export const randomToken = () => randomBytes(32).toString('base64url');

/** Token ngẫu nhiên 256 bit nên SHA-256 là đủ, không cần hàm băm chậm. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
