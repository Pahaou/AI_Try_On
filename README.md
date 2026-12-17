# AI Beauty Virtual Try-On

Website mỹ phẩm cho phép chọn sản phẩm từ catalog, tải ảnh hoặc bật camera và thử màu trực tiếp trên khuôn mặt bằng Computer Vision.

## Trạng thái

Đã có nền tảng, thử son, má hồng, phấn mắt và kem nền (Giai đoạn 2, 7), catalog, trang chủ, tài khoản (Giai đoạn 1, 3, 4) và lưu ảnh (Giai đoạn 5), khu vực quản trị (Giai đoạn 6), cộng đồng (Giai đoạn 8) và trợ lý tư vấn (Giai đoạn 9). Còn lại ở [roadmap](tasks/todo.md).

| Phần | Đã có | Chưa có |
|---|---|---|
| Frontend | Trang chủ, danh sách và chi tiết sản phẩm, thử màu bằng ảnh tải lên hoặc ảnh chụp từ camera, lưu và chia sẻ kết quả, tài khoản, yêu thích, đánh giá, Beauty Tips, cộng đồng, thông báo, trợ lý tư vấn, khu vực quản trị | Giỏ hàng |
| Backend | `health`, `categories`, `brands`, `products` (chỉ đọc), ghi nhận phiên thử, lưu ảnh riêng tư, xác thực, yêu thích, đánh giá, Beauty Tips, cộng đồng, báo cáo, thông báo, trợ lý tư vấn và các API quản trị | Giỏ hàng |
| Database | 26 bảng, migration, seed mẫu | |
| AI Engine | Lipstick, Blush, Eyeshadow, Foundation | Thử nhiều loại cùng lúc, phát hiện vùng bị che |
| Docker | Frontend, backend, PostgreSQL, hộp thư giả Mailpit | |

## Chạy bằng Docker

1. Sao chép `.env.example` thành `.env`, thay `replace-with-local-secret` ở **cả hai** dòng `POSTGRES_PASSWORD` và `DATABASE_URL` bằng cùng một mật khẩu. Đặt `JWT_ACCESS_SECRET` là chuỗi ngẫu nhiên ít nhất 32 ký tự. Muốn có tài khoản quản trị thì điền `ADMIN_EMAIL` và `ADMIN_PASSWORD`, rồi đăng nhập và mở http://localhost:5173/admin.
2. Chạy `docker compose up --build`.
3. Mở http://localhost:5173. Email hệ thống gửi (đặt lại mật khẩu) nằm ở http://localhost:8025, không đi ra ngoài.

## Phát triển

Cần Node.js 24 và file `.env` như trên.

```bash
docker compose up -d postgres mailpit
npm install
npm run db:setup       # tạo Prisma client, migration, seed
npm run dev:backend    # http://localhost:3000/api/v1
npm run dev:frontend   # http://localhost:5173, chạy ở terminal khác
```

| Lệnh | Tác dụng |
|---|---|
| `npm test` | Test API, database và AI Engine. Tự xóa và tạo lại database có hậu tố `_test` |
| `npm run e2e --workspace frontend` | Test giao diện trong Chrome, có camera giả lập. Cần `postgres` và `mailpit` đang chạy. Dùng cổng 3100, 5273 và database có hậu tố `_e2e` |
| `npm run typecheck` | Kiểm tra kiểu backend và AI Engine, gồm cả seed và test |
| `npm run build` | Build frontend và backend |
| `npm run fetch-models --workspace ai-engine` | Tải model AI vào `frontend/public/mediapipe`. Tự chạy trước `dev:frontend` và `build` |
| `npm run evaluate --workspace ai-engine` | Đo chất lượng AI trên bộ ảnh đánh giá (cần Chrome) |
| `npm run db:migrate --workspace backend` | Tạo migration sau khi sửa schema |
| `npm run db:sample-images --workspace backend` | Đưa ảnh của catalog mẫu lên Cloudinary. Chạy một lần sau khi điền `CLOUDINARY_*`; bỏ qua sản phẩm, danh mục đã có ảnh |

Đổi `POSTGRES_PASSWORD` sau lần chạy đầu không có tác dụng, vì PostgreSQL chỉ đọc nó khi tạo volume.

## Công nghệ

- Web: React, TypeScript, Vite, Tailwind CSS, React Router, Axios, Zustand.
- API: Node.js, Express, TypeScript, REST, JWT, Prisma.
- Database: PostgreSQL.
- AI: MediaPipe Face Landmarker, Canvas API, chạy trong trình duyệt.
- Ảnh: Cloudinary. Điền ba biến `CLOUDINARY_*` trong `.env`; Cloud name nằm ở trang Dashboard, không phải tên dự án. Bỏ trống thì website vẫn chạy, chỉ không lưu được ảnh.
- Trợ lý tư vấn: Google Gemini. Tạo khóa ở https://aistudio.google.com/apikey rồi điền `GEMINI_API_KEY` trong `.env`. Bỏ trống thì website vẫn chạy, chỉ không có trợ lý. Đọc [điều kiện sử dụng](docs/architecture.md#6-trợ-lý-tư-vấn-dùng-google-gemini) trước khi mở cho người ngoài.
- Triển khai: Docker Compose, hoặc Vercel với database Neon, xem [hướng dẫn](docs/architecture.md#chạy-trên-vercel). Bản đang chạy: https://ai-beauty-tryon.vercel.app

## Tài liệu

- [Yêu cầu chức năng](docs/requirements.md)
- [Kiến trúc](docs/architecture.md)
- [Database](docs/database.md)
- [API](docs/api.md)
- [AI Engine](docs/ai-engine.md)
- [UI/UX](docs/ui-ux.md)
- [Roadmap và công việc](tasks/todo.md)
