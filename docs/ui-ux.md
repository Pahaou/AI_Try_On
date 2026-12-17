# UI/UX

## Phong cách

Mỹ phẩm Hàn Quốc hiện đại: tối giản, thanh lịch, tự nhiên. Màu sản phẩm là điểm nhấn, giao diện giữ trung tính để không làm sai cảm nhận màu.

| Token | Giá trị | Dùng cho |
|---|---|---|
| `cream` | `#F7F3ED` | Nền trang |
| `beige` | `#F0E8DF` | Nền khu vực phụ |
| `nude` | `#E9D5CC` | Mảng hình, trạng thái chọn |
| `pink` | `#F1D9D9` | Nhấn nhẹ |
| `rose` | `#A84F58` | Nút chính, liên kết |
| `brown` | `#322925` | Chữ, thanh thông báo |

- Các giá trị trên lấy từ giao diện hiện có, trừ `pink` là đề xuất mới. Khi triển khai đưa hết vào Tailwind theme.
- Tiêu đề Playfair Display, nội dung Be Vietnam Pro, cả hai có đủ dấu tiếng Việt và được tự host.
- Sản phẩm chưa có ảnh thì hiện các dải màu thật của nó, không dùng ảnh minh họa. Chưa danh mục nào có ảnh thì trang chủ hiện danh sách chữ.
- Ảnh của catalog mẫu là ảnh dựng 3D của dự án, mỗi màu một ảnh theo đúng mã HEX trong database. Ảnh sản phẩm nên vuông và chừa lề hai bên, vì thẻ sản phẩm cắt theo tỷ lệ 4:5.
- Cỡ chữ nội dung tối thiểu 14 px.
- Icon dùng `lucide-react`, không dùng emoji.
- Góc vuông hoặc bo tối đa 4 px. Không dùng gradient trang trí.
- Chuyển động 150 đến 250 ms, chỉ với opacity và transform, tắt khi `prefers-reduced-motion`.

## Tham khảo Lemonade

Chỉ học cấu trúc, không dùng logo, ảnh hay nội dung.

| Lemonade | Áp dụng |
|---|---|
| Menu theo vùng: Nền, Môi, Mắt | Giữ cách chia này |
| Trang chủ: hero, sản phẩm, banner, Beauty Tips, footer | Giữ, thêm khu vực Try-On ngay sau hero |
| Trang chi tiết có tab mô tả, thành phần, hướng dẫn | Giữ ba phần, hiện thẳng trên trang vì nội dung ngắn |
| Thẻ sản phẩm không hiện bảng màu | Hiện chấm màu và nút thử |
| Màu hiển thị dạng nút chữ | Dùng ô màu kèm tên |
| Bộ lọc chỉ theo loại sản phẩm | Thêm thương hiệu và "có thể thử ảo" |
| Không thấy tính năng thử ảo | Đây là điểm khác biệt chính |

## Các trang

| Đường dẫn | Trang |
|---|---|
| `/` | Trang chủ |
| `/products`, `/products/:slug` | Danh sách, chi tiết |
| `/try-on?shade=<id>` | Beauty Studio |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Tài khoản |
| `/profile` | Hồ sơ, yêu thích, đánh giá, bài viết |
| `/profile/try-on` | Ảnh đã lưu, lịch sử thử, chia sẻ lên Cộng đồng |
| `/tips`, `/tips/:slug` | Beauty Tips |
| `/community`, `/community/:id` | Bài cộng đồng, bình luận |
| `/notifications` | Thông báo |
| `/admin` | Tổng quan; `/admin/products`, `categories`, `brands`, `reviews`, `community`, `reports`, `posts`, `users` |

Beauty Assistant là một khung mở từ góc màn hình, không phải trang riêng, có ở mọi trang trừ khu vực quản trị. Hội thoại giữ nguyên khi sang trang khác và mất khi tải lại. Trang chi tiết dùng slug trên URL, nên `GET /products/:id` sẽ nhận cả UUID lẫn slug.

## Trang AI Try-On

```text
Desktop                                      Mobile
┌──────────────────────────┬─────────────┐   ┌───────────────┐
│                          │ Loại, SP    │   │               │
│   Ảnh hoặc camera        │ Tên màu     │   │ Ảnh / camera  │
│                          │ ○ ○ ● ○ ○   │   │     │↔│       │
│        │ ↔ │             │ Cường độ    │   ├───────────────┤
│   thanh trượt trước/sau  │ ──────●──   │   │ ○ ○ ● ○ ○  →  │
│                          │             │   │ ─────●───     │
│ [Ảnh khác] [Camera]      │ [Tải] [Lưu] │   │ [Tải]  [Lưu]  │
└──────────────────────────┴─────────────┘   └───────────────┘
```

| Trạng thái | Hiển thị |
|---|---|
| Bắt đầu | Nút tải ảnh, nút bật camera, dòng "Ảnh được xử lý trên thiết bị của bạn" |
| Tải model | Ảnh gốc và dòng trạng thái. Chưa có phần trăm, vì MediaPipe không báo tiến độ |
| Camera | Khung căn mặt, nút chụp, nút tắt |
| Đang phân tích | Ảnh gốc và chỉ báo đang xử lý |
| Có kết quả | Thanh so sánh, bảng màu, cường độ, tải, lưu |
| Lỗi | Ảnh gốc, lý do, cách khắc phục, nút thử lại |

- Nền quanh ảnh là màu trung tính, không ngả hồng, để không đánh lừa cảm nhận màu.
- Loại trang điểm (son, má hồng, phấn mắt, kem nền) là nhóm radio phía trên sản phẩm. Đổi loại giữ nguyên ảnh, không phân tích lại.
- Bảng màu là nhóm radio có tên màu, không chỉ phân biệt bằng màu.
- Thanh cường độ và thanh trước/sau dùng `input type="range"` để có sẵn hỗ trợ bàn phím và trình đọc màn hình.
- Bấm Lưu khi chưa đăng nhập sẽ mở hộp đăng nhập và giữ nguyên kết quả đang xem.
- Hộp đồng ý có hai ô riêng: lưu kết quả và lưu ảnh gốc, cả hai mặc định không chọn.
- Dưới kết quả có ghi chú: "Màu thực tế có thể khác do màn hình và ánh sáng."

## Responsive

Kiểm thử ở 375, 768 và 1280 px. Vùng chạm tối thiểu 44 px.
