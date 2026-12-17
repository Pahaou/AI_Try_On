# Roadmap và công việc

Mỗi giai đoạn chỉ xong khi build và kiểm thử đều qua. Lipstick làm trước tài khoản và quản trị, vì đây là chức năng cốt lõi và có rủi ro kỹ thuật cao nhất.

## Giai đoạn 0: Thiết kế

- [x] Kiểm tra repository và build thử trên bản sao.
- [x] Đặc tả, kiến trúc, API, AI Engine, UI/UX.
- [x] Schema 26 bảng, đã chạy migration và kiểm tra ràng buộc trên PostgreSQL tạm.
- [x] Người dùng duyệt thiết kế, gồm việc chạy AI trong trình duyệt.

## Giai đoạn 1: Nền tảng

- [x] Khởi tạo Git.
- [x] Sửa xung đột dependency, nâng React Router 7, Zod 4, Express 5; có lockfile.
- [x] Sửa khai báo kiểu Vite, đọc `.env` ở thư mục gốc, cổng PostgreSQL đổi được.
- [x] Migration đầu tiên kèm CHECK constraint; seed có `tryOnType`, `finish`, SKU.
- [x] Tách `catalog` thành các lớp; chỉ trả trường công khai.
- [x] Kiểm tra biến môi trường khi khởi động, xử lý lỗi chung.
- [x] Vitest, Supertest với database thật.
- [x] Dockerfile cho frontend, backend; Compose chạy đủ từ volume trống.

Còn lại: `npm audit` báo 4 mục mức cao, đều trong công cụ dòng lệnh của Prisma 6 (`effect`, `deepmerge-ts`). Chúng không xử lý dữ liệu người dùng. Sửa dứt điểm cần nâng lên Prisma 7.

## Giai đoạn 2: Lipstick Try-On

- [x] `ai-engine`: nhận diện, kiểm tra ảnh, mask môi, áp màu OKLab, ước lượng ánh sáng.
- [x] Tìm nguồn ảnh đánh giá, danh sách ở `docs/ai-engine.md`.
- [x] Tải bộ ảnh đã duyệt, viết công cụ đo `npm run evaluate`.
- [x] Hiệu chỉnh ngưỡng, phát hiện ảnh mờ.
- [x] So sánh có và không có OpenCV: không có tốt hơn. Kết quả ở `docs/ai-engine.md`.
- [x] **Điểm dừng:** người dùng duyệt chất lượng ngày 2026-12-16; chưa dùng OpenCV cho Lipstick.
- [ ] Phát hiện môi bị che.
- [x] Trang Try-On: tải ảnh, camera, bảng màu, cường độ, trước/sau, tải về.
- [x] Ghi nhận phiên thử qua API.
- [x] Kiểm thử Playwright với camera giả lập, kiểm tra không có ảnh nào rời trình duyệt.

Nghiệm thu: đạt ngưỡng chất lượng, thử được mọi màu son trong database.

## Giai đoạn 3: Catalog và trang chủ

- [x] Design token, layout, component dùng chung.
- [x] Thay DM Sans bằng Be Vietnam Pro, tự host font thay vì tải từ Google.
- [x] Sửa trang chủ: lưới sản phẩm, tìm kiếm chuyển sang trang danh sách, bỏ nút yêu thích và giỏ hàng tới khi có chức năng.
- [x] Danh sách: tìm không dấu, lọc, sắp xếp, phân trang qua API.
- [x] Trang chi tiết: ảnh, bảng màu, SKU, thành phần, hướng dẫn.
- [x] Trang chủ: hero, giới thiệu thử ảo, danh mục, nổi bật, mới nhất, footer. Beauty Tips chuyển sang Giai đoạn 6, vì trước đó chưa có cách tạo bài viết.

## Giai đoạn 4: Tài khoản

- [x] Đăng ký, đăng nhập, refresh, đăng xuất, phân quyền; admin đầu tiên từ biến môi trường.
- [x] Quên và đặt lại mật khẩu.
- [x] Hồ sơ, yêu thích, đánh giá; hiện điểm và đánh giá ở trang chi tiết. Giao diện duyệt đánh giá làm ở Giai đoạn 6.

## Giai đoạn 5: Lưu kết quả

- [x] Hộp đồng ý, tải ảnh riêng tư lên Cloudinary, URL có hạn.
- [x] Lịch sử, kết quả đã lưu, xóa từng mục và toàn bộ.
- [x] Tác vụ dọn ảnh, kiểm thử lỗi giữa chừng.
- [x] Xóa tài khoản xóa cả ảnh.

## Giai đoạn 6: Admin

- [x] Quản lý sản phẩm, màu, phiên bản, danh mục, thương hiệu.
- [x] Tải ảnh sản phẩm và ảnh bài viết.
- [x] Ảnh danh mục, thay ảnh sản phẩm, chọn ảnh ngay khi tạo sản phẩm, ảnh cho catalog mẫu.
- [x] Quản lý người dùng, duyệt đánh giá, bài viết Beauty Tips; khu vực Beauty Tips trên trang chủ.
- [x] Thống kê lượt thử.

## Giai đoạn 7: Mở rộng Try-On

- [x] Engine: mask và cách bám màu cho Blush, Eyeshadow, Foundation; bộ đo và test cho từng loại.
- [x] **Điểm duyệt:** người dùng duyệt cả ba loại ngày 2026-12-17.
- [x] Bật các loại đã duyệt trên website: trang thử, nút thử ở sản phẩm, bộ lọc, dữ liệu mẫu, E2E.

Seed không ghi đè sản phẩm đã có. Database tạo trước giai đoạn này cần chọn "Loại thử ảo" cho sản phẩm trong trang quản trị.

## Giai đoạn 8: Community

- [x] Bài viết, bình luận, thích, báo cáo, thông báo, kiểm duyệt.
- [x] Chia sẻ kết quả thử.

## Giai đoạn 9: Beauty Assistant

- [x] Tư vấn dựa trên catalog, kiểm thử không bịa sản phẩm.
- [x] Hỏi thử với Gemini thật.

## Giai đoạn 10: Hoàn thiện

- [x] Đưa website lên Vercel, kiểm tra trên địa chỉ thật.
- [ ] Nối dịch vụ gửi email thật để bật lại quên mật khẩu trên Vercel.
- [ ] Giỏ hàng và đơn hàng, nếu nằm trong phạm vi.
- [ ] E2E toàn hệ thống, rà soát bảo mật, hiệu năng, khả năng tiếp cận.

## Quyết định cần có

| Câu hỏi | Cần trước | Mặc định nếu không có ý kiến |
|---|---|---|
| Dịch vụ gửi email thật? | Khi triển khai | Đang dùng hộp thư giả Mailpit; đặt `DOCKER_SMTP_URL` và `MAIL_FROM` để đổi |
| Thời hạn lưu ảnh? | Khi triển khai | Đang dùng: ảnh gốc 30 ngày, kết quả tới khi người dùng xóa |
| Gemini gói miễn phí hay trả phí? | Khi triển khai | Đã chọn Google Gemini. Gói miễn phí cho Google dùng nội dung chat, xem mục 6 của [kiến trúc](../docs/architecture.md) |
| Có làm giỏ hàng và đặt hàng không? | Giai đoạn 10 | Chỉ giữ bảng trong database |
