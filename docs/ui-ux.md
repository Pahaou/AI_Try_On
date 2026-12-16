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
- Tiêu đề Playfair Display, nội dung DM Sans, tự host thay vì tải từ Google. DM Sans không có bộ chữ tiếng Việt nên các chữ như "ả", "ề" bị thay bằng font khác; cần chọn font nội dung khác ở Giai đoạn 3.
- Cỡ chữ nội dung tối thiểu 14 px. Giao diện hiện có nhiều chỗ 8 đến 12 px, cần tăng.
- Icon dùng `lucide-react`, không dùng emoji.
- Góc vuông hoặc bo tối đa 4 px. Không dùng gradient trang trí.
- Chuyển động 150 đến 250 ms, chỉ với opacity và transform, tắt khi `prefers-reduced-motion`.

## Tham khảo Lemonade

Chỉ học cấu trúc, không dùng logo, ảnh hay nội dung.

| Lemonade | Áp dụng |
|---|---|
| Menu theo vùng: Nền, Môi, Mắt | Giữ cách chia này |
| Trang chủ: hero, sản phẩm, banner, Beauty Tips, footer | Giữ, thêm khu vực Try-On ngay sau hero |
| Trang chi tiết có tab mô tả, thành phần, hướng dẫn | Giữ |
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
| `/profile` | Hồ sơ, yêu thích, lịch sử, kết quả |
| `/tips`, `/community` | Bài viết, cộng đồng |
| `/admin/*` | Quản trị |

Beauty Assistant là một khung mở từ góc màn hình, không phải trang riêng. Trang chi tiết dùng slug trên URL, nên `GET /products/:id` sẽ nhận cả UUID lẫn slug.

## Trang AI Try-On

```text
Desktop                                      Mobile
┌──────────────────────────┬─────────────┐   ┌───────────────┐
│                          │ Sản phẩm    │   │               │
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

- Nền quanh ảnh là màu trung tính, không ngả hồng, để không đánh lừa cảm nhận màu son.
- Bảng màu là nhóm radio có tên màu, không chỉ phân biệt bằng màu.
- Thanh cường độ và thanh trước/sau dùng `input type="range"` để có sẵn hỗ trợ bàn phím và trình đọc màn hình.
- Bấm Lưu khi chưa đăng nhập sẽ mở hộp đăng nhập và giữ nguyên kết quả đang xem.
- Hộp đồng ý có hai ô riêng: lưu kết quả và lưu ảnh gốc, cả hai mặc định không chọn.
- Dưới kết quả có ghi chú: "Màu thực tế có thể khác do màn hình và ánh sáng."

## Responsive

Kiểm thử ở 375, 768 và 1280 px. Vùng chạm tối thiểu 44 px.
