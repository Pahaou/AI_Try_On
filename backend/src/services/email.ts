import { createTransport } from 'nodemailer';
import { env } from '../config/env.js';

// SMTP_URL trống thì không có email nào được gửi: forgotPassword từ chối trước khi tới đây
const transport = createTransport(env.SMTP_URL || {});

export async function sendPasswordReset(to: string, name: string, link: string) {
  await transport.sendMail({
    from: env.MAIL_FROM,
    to,
    subject: 'Đặt lại mật khẩu Mai Beauty',
    text: `Chào ${name},

Bạn vừa yêu cầu đặt lại mật khẩu. Mở liên kết sau trong vòng 30 phút, liên kết chỉ dùng được một lần:

${link}

Nếu bạn không yêu cầu, hãy bỏ qua email này. Mật khẩu hiện tại vẫn giữ nguyên.`
  });
}
