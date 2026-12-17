# Kiến trúc

## Tổng quan

```text
┌──────────────── Trình duyệt ────────────────┐
│ React (pages, features, stores, services)   │
│        │                                    │
│        ▼                                    │
│ ai-engine: MediaPipe + Canvas               │
│ (ảnh khuôn mặt được xử lý tại đây)          │
└────────┬────────────────────────────────────┘
         │ REST /api/v1: catalog, phiên thử, ảnh chỉ khi đã đồng ý
         ▼
   Express API ── Prisma ── PostgreSQL
         ├── Cloudinary (ảnh sản phẩm công khai, ảnh người dùng riêng tư)
         └── Google Gemini (câu hỏi cho trợ lý và danh sách sản phẩm đang bán)
```

## Quyết định chính

### 1. AI chạy trong trình duyệt

`ai-engine` là một package TypeScript trong workspace, được frontend import. Không có AI service riêng trong Docker Compose.

- **Riêng tư:** ảnh khuôn mặt không phải rời thiết bị để thử màu.
- **Tốc độ:** camera trực tiếp cần xử lý từng khung hình, gửi qua mạng sẽ trễ.
- **Vận hành:** server không cần GPU và không tăng tải theo số lượt thử.

Đổi lại, hiệu năng phụ thuộc thiết bị và lần đầu phải tải model. Nếu prototype không đạt trên điện thoại tầm trung, phương án dự phòng là chạy cùng pipeline phía server sau interface `TryOnEngine`.

Hệ quả: backend không tự kiểm chứng được kết quả AI. Trạng thái và thời gian xử lý do client báo về, chỉ dùng cho lịch sử và thống kê, không dùng cho quyết định bảo mật.

### 2. Backend chia theo module, mỗi module đủ các lớp

```text
backend/src/modules/<tên>/
  routes.ts → controller.ts → service.ts → repository.ts
  validators.ts
```

Các lớp giữ đúng yêu cầu Routes, Controllers, Services, Repositories, Validators. Gom theo module để sửa một chức năng không phải mở năm thư mục.

- Controller chỉ đọc request và trả response.
- Service chứa nghiệp vụ và transaction, không biết gì về Express.
- Repository là nơi duy nhất gọi Prisma.

`modules/catalog/` là mẫu cho các module sau. Express 5 tự chuyển lỗi của hàm async tới middleware lỗi, nên controller không cần try/catch.

### 3. Xác thực

- Access token JWT sống 15 phút, giữ trong bộ nhớ (Zustand), không ghi vào localStorage.
- Refresh token là chuỗi ngẫu nhiên, nằm trong cookie `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`, sống 30 ngày. Database chỉ lưu hash.
- Mỗi lần refresh sẽ xoay token. Token cũ còn dùng được 10 giây, để tải lại trang giữa chừng không làm mất đăng nhập. Sau đó mà bị dùng lại thì đóng mọi phiên của người đó.
- Mỗi yêu cầu đọc lại người dùng từ database, nên khóa tài khoản hay đổi quyền có hiệu lực ngay.
- Cookie có cờ `Secure` khi `APP_URL` là https.
- Mật khẩu băm bằng `scrypt` có sẵn trong Node, không cần thêm thư viện.

`SameSite=Strict` đòi hỏi web và API cùng site. Nginx của frontend (và proxy của Vite khi phát triển) chuyển tiếp `/api` sang backend, nên trình duyệt chỉ thấy một origin và backend không bật CORS.

### 4. Ảnh riêng tư đi qua backend

Client gửi ảnh dạng nhị phân, backend kiểm tra đăng nhập, quyền sở hữu, sự đồng ý, dung lượng và chữ ký file rồi mới đẩy lên Cloudinary dưới dạng `authenticated`.

Khi xem, API kiểm tra quyền rồi trả URL có hạn 5 phút của API `image/download`. Không dùng cơ chế token của Cloudinary vì tính năng đó cần gói Advanced. URL dạng này chỉ trả ảnh gốc, không tạo được thumbnail, nên ảnh kết quả được giới hạn cạnh dài 1600 px trước khi lưu.

### 5. Không để sót ảnh khi có lỗi

Database và Cloudinary không chung transaction, nên thứ tự thao tác là:

- **Lưu:** tạo dòng `tryon_results` với `deleted_at` đã đặt, tải ảnh lên, rồi xóa `deleted_at`. Nếu hỏng giữa chừng, dòng đó vẫn được coi là đã xóa và sẽ bị dọn.
- **Xóa:** đặt `deleted_at` để ẩn ngay, xóa ảnh trên Cloudinary, rồi mới xóa dòng.
- **Chia sẻ:** bài cộng đồng có ảnh cũng theo cách của bước Lưu. Cloudinary gỡ ảnh công khai khỏi bộ nhớ đệm sau khoảng nửa phút. Bài bị quản trị viên ẩn thì ảnh vẫn còn ở địa chỉ cũ tới khi người đăng xóa bài.
- **Dọn dẹp:** một tác vụ chạy mỗi giờ xử lý các dòng có `deleted_at` cũ hơn 1 giờ và ảnh gốc đã quá `input_expires_at`. Lỗi thì thử lại ở lượt sau.

Khóa ngoại `tryon_results → tryon_sessions` là `RESTRICT`, nên không thể xóa phiên khi ảnh kết quả chưa được dọn.

### 6. Trợ lý tư vấn dùng Google Gemini

Backend gửi hội thoại kèm danh sách sản phẩm đang bán tới model `gemini-3.5-flash-lite`, nhận về câu trả lời và slug các sản phẩm gợi ý. Slug không có trong database bị bỏ, nên thẻ sản phẩm luôn là hàng thật. Phần chữ của câu trả lời chỉ được ràng buộc bằng chỉ dẫn, không kiểm chứng được hoàn toàn.

- Gửi `store: false`, vì mặc định Google giữ hội thoại từ 1 đến 55 ngày. Backend không ghi hội thoại vào database hay log.
- Mỗi câu hỏi gửi tối đa 200 sản phẩm mới nhất. Catalog lớn hơn thì phải tìm sản phẩm liên quan trước khi gửi.
- Model quá tải (503) thì thử lại một lần rồi chuyển sang `gemini-3.1-flash-lite`. Hết hạn mức (429; gói miễn phí cho 15 câu mỗi phút với từng model) thì chuyển ngay. Vẫn lỗi thì báo lỗi, không có câu trả lời soạn sẵn.

[Điều khoản của Google](https://aistudio.google.com/docs/terms), đọc ngày 2026-12-17, có những điểm phải giữ:

- Gói miễn phí: Google dùng nội dung để cải thiện sản phẩm và có thể có người đọc. Gói trả phí thì không dùng để cải thiện sản phẩm, nhưng vẫn ghi log trong thời gian có hạn.
- Không dùng cho website hướng tới hoặc dễ có người dưới 18 tuổi truy cập. Khung tư vấn ghi rõ điều này nhưng không xác minh tuổi.
- Không tư vấn y tế. Phục vụ người dùng ở EEA, Thụy Sĩ hoặc Anh thì phải dùng gói trả phí.

## Cấu trúc source code

```text
AI-Try-On/
├── frontend/src/
│   ├── components/      # nút, input, dialog, swatch dùng chung
│   ├── pages/           # mỗi route một trang; admin/ được tải riêng
│   ├── features/        # auth, catalog, tryon, profile, community, admin, assistant
│   ├── services/        # axios client và hàm gọi API
│   ├── hooks/  stores/  types/  utils/
├── backend/
│   ├── src/
│   │   ├── modules/     # auth, catalog, tryon, media, favorites, reviews, posts, assistant, admin
│   │   ├── middleware/  # auth, role, validate, rate limit, error
│   │   ├── config/      # đọc và kiểm tra biến môi trường
│   │   ├── services/    # cloudinary, gemini, email
│   │   ├── db.ts
│   │   ├── app.ts       # cấu hình Express, test import trực tiếp
│   │   └── server.ts    # mở cổng
│   ├── tests/
│   └── prisma/          # schema.prisma, migrations/, seed.ts
├── ai-engine/
│   ├── face-detection/  # MediaPipe, kiểm tra chất lượng ảnh
│   ├── segmentation/    # mask môi, má, mắt, da
│   ├── lipstick-tryon/  blush-tryon/  eyeshadow-tryon/  foundation-tryon/
│   └── utils/           # chuyển không gian màu, hòa trộn
├── docs/  tasks/
├── docker-compose.yml
└── .env.example
```

Thư mục chỉ được tạo khi có mã nguồn đầu tiên cần tới.

## Docker Compose

| Service | Nội dung |
|---|---|
| `postgres` | Volume, healthcheck. Chỉ mở trên `127.0.0.1`, cổng mặc định 5433 |
| `migrate` | Chạy migration và seed một lần rồi thoát |
| `mailpit` | Hộp thư giả cho phát triển. Triển khai thật thì đặt `DOCKER_SMTP_URL` |
| `backend` | Chờ `migrate` xong. Không mở cổng ra host |
| `frontend` | Build tĩnh, Nginx phục vụ và chuyển tiếp `/api`. Cổng mặc định 5173 |

Trình duyệt chỉ cho dùng camera trên HTTPS hoặc `localhost`. Thử bằng điện thoại qua địa chỉ LAN cần chứng chỉ HTTPS cục bộ.

### Chạy trên Vercel

`vercel.json` mô tả toàn bộ: giao diện là tệp tĩnh, cả API là một hàm (`api/index.mjs`) ở Singapore, cạnh database Neon. `scripts/build-vercel.mjs` chạy migration và seed trước khi build giao diện, chỉ ở bản chính thức.

Mỗi lần đẩy lên nhánh `main`, Vercel tự build và cập nhật website. Build lỗi thì bản đang chạy giữ nguyên, nhưng migration đã chạy thì không tự lùi lại. Nhánh khác chỉ có bản xem trước, không nối với database.

Khác với Docker:

- Không có tiến trình chạy liên tục. Việc làm sau khi trả lời (xóa ảnh, gửi email) phải bọc trong `waitUntil`. Tác vụ dọn ảnh do Vercel gọi `GET /api/v1/cron/clean-media` mỗi ngày một lần, là mức tối đa của gói miễn phí, nên ảnh gốc hết hạn có thể còn thêm tới một ngày.
- Yêu cầu tối đa 4,5 MB. Trình duyệt thu nhỏ ảnh còn 1600 px trước khi gửi, nên thường không chạm tới.
- Giới hạn tần suất đếm theo từng bản của hàm, nên lỏng hơn khi Vercel chạy nhiều bản.
- Biến cần đặt: `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (Neon tự điền), `APP_URL`, `JWT_ACCESS_SECRET`, `CRON_SECRET`, `CLOUDINARY_*`, `GEMINI_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, và `SMTP_URL`, `MAIL_FROM` nếu muốn gửi email.

## Thư viện dự kiến thêm

| Thư viện | Dùng cho |
|---|---|
| `jose` | Ký và kiểm tra JWT |
| `nodemailer` | Email đặt lại mật khẩu |
| `express-rate-limit` | Giới hạn tần suất |
| `@playwright/test` | Kiểm thử E2E |

## Kiểm thử

| Loại | Công cụ | Phạm vi |
|---|---|---|
| Unit | Vitest | Màu, mask, service |
| API và database | Vitest, Supertest, PostgreSQL thật | Auth, phân quyền, ràng buộc, upload |
| AI | Vitest, Playwright | Chỉ số trong ai-engine.md trên bộ ảnh mẫu |
| E2E và responsive | Playwright | Luồng thử màu với camera giả lập, ba kích thước màn hình |

## Rủi ro kỹ thuật

| Rủi ro | Mức | Cách xử lý |
|---|---|---|
| Viền môi lệch khi nghiêng mặt, có râu, tay hoặc tóc che | Cao | Prototype trước tiên, từ chối ảnh ngoài ngưỡng, đo IoU |
| Màu trên màn hình khác sản phẩm thật | Cao | Lưu `finish` và `coverage` theo từng màu, ghi chú cho người dùng, hiệu chỉnh với ảnh swatch thật |
| Chất lượng không đều giữa các tông da | Cao | Báo cáo chỉ số riêng từng nhóm tông da, không chỉ số trung bình |
| Thiết bị yếu hoặc khác biệt trình duyệt | Trung bình | Giảm độ phân giải camera, chuyển CPU khi GPU lỗi, kiểm thử Safari iOS |
| Model và WASM nặng ở lần tải đầu | Trung bình | Chỉ tải khi vào trang thử, tự host, cache dài hạn, hiện tiến độ |
| Lộ hoặc sót ảnh khuôn mặt | Cao | Mục 4 và 5 ở trên, có kiểm thử lỗi giữa chừng |
| Chatbot bịa sản phẩm | Trung bình | Thẻ sản phẩm chỉ lấy từ database; mục 6 ở trên |
