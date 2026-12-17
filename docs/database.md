# Thiết kế PostgreSQL

Nguồn định nghĩa duy nhất là [schema.prisma](../backend/prisma/schema.prisma). Tài liệu này giải thích thiết kế và những phần Prisma không biểu diễn được.

Các ràng buộc được kiểm thử trong [database.test.ts](../backend/tests/database.test.ts).

## Quy ước

- Khóa chính UUID. Bảng nối dùng khóa ghép từ hai UUID.
- Tiền dùng `DECIMAL(12,2)`, thời gian dùng `TIMESTAMPTZ`, dữ liệu linh hoạt dùng `JSONB`.
- Bảng và cột dùng snake_case.
- Có `created_at` và `updated_at`. Riêng bảng nối chỉ thêm và xóa nên chỉ có `created_at`.
- Ảnh chỉ lưu storage key, không lưu nhị phân.

## Quan hệ chính

```mermaid
erDiagram
  users ||--o{ user_roles : ""
  roles ||--o{ user_roles : ""
  users ||--o{ refresh_tokens : ""
  users ||--o{ password_reset_tokens : ""
  categories ||--o{ products : ""
  brands ||--o{ products : ""
  products ||--o{ product_shades : ""
  products ||--o{ product_variants : ""
  product_shades |o--o{ product_variants : ""
  products ||--o{ product_images : ""
  products ||--o{ product_ingredients : ""
  ingredients ||--o{ product_ingredients : ""
  users |o--o{ tryon_sessions : ""
  product_shades ||--o{ tryon_sessions : ""
  tryon_sessions ||--o{ tryon_results : ""
  tryon_results |o--o{ posts : ""
  users ||--o{ favorites : ""
  users ||--o{ reviews : ""
  users ||--o{ posts : ""
  posts ||--o{ comments : ""
  posts ||--o{ likes : ""
  users ||--o| carts : ""
  carts ||--o{ cart_items : ""
  product_variants ||--o{ cart_items : ""
  users ||--o{ orders : ""
  orders ||--o{ order_items : ""
  product_variants ||--o{ order_items : ""
```

## Danh sách bảng

| Nhóm | Bảng |
|---|---|
| Authentication | `users`, `roles`, `user_roles`, `refresh_tokens`*, `password_reset_tokens`* |
| Product | `categories`, `brands`, `products`, `product_variants`, `product_shades`, `product_images`, `ingredients`, `product_ingredients` |
| Try-On | `tryon_sessions`, `tryon_results` |
| Personalization | `favorites`, `reviews`, `notifications` |
| Community | `posts`, `comments`, `likes`, `reports`* |
| E-commerce | `carts`, `cart_items`, `orders`, `order_items` |

\* Ba bảng ngoài danh sách yêu cầu ban đầu, cần cho thu hồi phiên, quên mật khẩu và báo cáo nội dung.

## Điểm thiết kế đáng chú ý

**Màu và phiên bản.** `product_shades` thuộc sản phẩm và mô tả màu để AI dùng. `product_variants` là đơn vị bán (SKU), bằng màu nhân dung tích, có tồn kho. Một màu bán ở hai dung tích chỉ khai báo màu một lần.

**Giá.** `products.price` là giá gốc. `product_variants.price` chỉ điền khi khác giá gốc.

**Thông số màu cho AI.** Mã hex không đủ để mô phỏng son, nên mỗi màu có thêm `finish` (lì, satin, bóng, nhũ) và `coverage` (độ che phủ 0 đến 1).

**Màu luôn thuộc đúng sản phẩm.** `tryon_sessions` và `product_variants` dùng khóa ngoại ghép `(shade_id, product_id)`, nên database tự từ chối cặp sai.

**Bài viết.** `posts.kind` phân biệt Beauty Tips (`ARTICLE`) và bài cộng đồng (`COMMUNITY`).

**Báo cáo.** `reports` có ba khóa ngoại tới bài viết, bình luận, đánh giá. Đúng một cột được điền.

**Thông báo.** `notifications` chỉ lưu loại và mã bài viết. Tiêu đề được đọc lúc hiển thị, nên không giữ bản sao nội dung đã xóa.

## tryon_sessions và tryon_results

| Yêu cầu | Cột |
|---|---|
| Người dùng | `user_id`, null với khách |
| Sản phẩm, màu | `product_id`, `shade_id` |
| Ảnh đầu vào | `input_storage_key`, `input_expires_at` |
| Ảnh kết quả | `tryon_results.output_storage_key`, một phiên có thể lưu nhiều kết quả |
| Trạng thái | `status`: `PROCESSING` → `SUCCEEDED` hoặc `FAILED`, kèm `error_code` |
| Thời gian xử lý | `processing_started_at`, `processing_finished_at`, `duration_ms` |
| Sự đồng ý | `store_input_consent`, `store_result_consent`, `consent_version`, `consent_at` |
| Metadata | `metadata` (phiên bản model, thiết bị), `tryon_results.parameters` (cường độ) |

Một phiên ứng với một màu đã thử. Đổi cường độ không tạo phiên mới. Xóa lịch sử là xóa hẳn dòng, nên thống kê lượt thử giảm theo. Phiên của khách không chứa ảnh hay thông tin cá nhân, chỉ phục vụ thống kê.

`metadata` không được chứa landmark hay bất kỳ dữ liệu hình học khuôn mặt nào.

## Ràng buộc viết bằng SQL

Prisma không hỗ trợ CHECK, nên các ràng buộc sau nằm ở cuối [migration đầu tiên](../backend/prisma/migrations/20261216070431_init/migration.sql). Khi sửa cột liên quan phải tự cập nhật chúng.

| Bảng | Ràng buộc |
|---|---|
| `products`, `product_variants` | Giá và tồn kho không âm |
| `product_shades` | Mã hex đúng dạng `#RRGGBB`, `coverage` từ 0 đến 1 |
| `reviews` | `rating` từ 1 đến 5 |
| `tryon_sessions` | Có ảnh gốc thì phải có đồng ý, thời điểm đồng ý và hạn lưu |
| `reports` | Đúng một đối tượng bị báo cáo |
| `cart_items`, `order_items` | Số lượng lớn hơn 0, đơn giá không âm |

Sự đồng ý lưu ảnh kết quả nằm ở bảng khác nên được kiểm tra trong service, cùng transaction với việc tạo `tryon_results`.

## Quy tắc xóa

| Quan hệ | Quy tắc |
|---|---|
| Danh mục, thương hiệu → sản phẩm | `RESTRICT` |
| Sản phẩm, màu → phiên thử | `RESTRICT`, sản phẩm chỉ được lưu trữ |
| SKU → dòng đơn hàng | `RESTRICT`, dòng đơn giữ bản chụp tên, SKU và giá |
| Phiên thử → kết quả | `RESTRICT`, phải xóa ảnh trước |
| Người dùng → yêu thích, đánh giá, bình luận, token | `CASCADE` |
| Người dùng → đơn hàng, bài viết | `RESTRICT` |

Soft delete (`deleted_at`) có ở `users`, `products`, `tryon_sessions`, `tryon_results`, `posts`.

**Xóa tài khoản:** thu hồi token, đánh dấu xóa mọi phiên, kết quả và bài cộng đồng (bài Beauty Tips là nội dung của cửa hàng nên giữ lại) để tác vụ dọn ảnh xử lý, rồi thay tên và email bằng giá trị ẩn danh. Dòng `users` được giữ lại để đơn hàng không mất tham chiếu.

## Transaction

- Đăng ký: tạo người dùng và gán vai trò.
- Đặt lại mật khẩu: đổi mật khẩu, đánh dấu token đã dùng, thu hồi phiên.
- Xoay refresh token: đánh dấu bằng `UPDATE` có điều kiện. `revoked_at` chỉ có nghĩa "đã đổi lấy token mới"; đăng xuất và đổi mật khẩu xóa hẳn dòng.
- Lưu sản phẩm cùng màu, SKU và thành phần.
- Đặt hàng: trừ kho có điều kiện `stock >= quantity`, tạo đơn và dòng đơn.

Không giữ transaction mở trong lúc gọi Cloudinary.

## Tìm kiếm

Dùng extension `unaccent` để "son moi" khớp "Son môi". Mọi từ khóa phải xuất hiện trong tên sản phẩm, thương hiệu hoặc danh mục. Catalog nhỏ chưa cần chỉ mục trigram.

## Migration và seed

- Migration có phiên bản; local dùng `prisma migrate dev`, khi triển khai dùng `prisma migrate deploy`.
- Seed tạo vai trò và catalog mẫu. Khi đã có bất kỳ sản phẩm nào ngoài catalog mẫu, seed không thêm sản phẩm nữa. Chạy lại không ghi đè dữ liệu đã sửa. Nếu có `ADMIN_EMAIL`, `ADMIN_PASSWORD` và chưa có quản trị viên nào, seed tạo tài khoản quản trị đầu tiên.
