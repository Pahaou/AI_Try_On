# REST API

## Quy ước

- Tiền tố `/api/v1`, JSON camelCase, ID là UUID, giá tiền trả dạng chuỗi.
- Danh sách: nhận `page` và `limit` (tối đa 48), trả `{ items, page, limit, total }`.
- Đăng nhập: header `Authorization: Bearer <accessToken>`.
- Lỗi: `{ "error": { "code", "message", "details?" } }`.

| HTTP | Mã lỗi |
|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_RESET_TOKEN` |
| 401 | `UNAUTHENTICATED` |
| 403 | `FORBIDDEN`, `WRONG_PASSWORD`, `CONSENT_REQUIRED` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT` |
| 413, 415 | `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA` |
| 429 | `RATE_LIMITED` |
| 500, 503 | `INTERNAL_ERROR`, `STORAGE_UNAVAILABLE` |

Tài nguyên riêng tư của người khác trả 404, không trả 403, để không lộ sự tồn tại.

Cột Quyền: K là khách, U là USER, A là ADMIN.

## Authentication

| Endpoint | Quyền | Body hoặc kết quả |
|---|---|---|
| `POST /auth/register` | K | `{email, password, name}` → 201 `{user, accessToken}` và cookie |
| `POST /auth/login` | K | `{email, password}` → `{user, accessToken}` và cookie |
| `POST /auth/refresh` | Cookie | → `{user, accessToken}`, xoay cookie. Không có cookie thì trả 204 |
| `POST /auth/logout` | Cookie | 204 |
| `POST /auth/password/forgot` | K | `{email}` → luôn 202 |
| `POST /auth/password/reset` | K | `{token, password}` → 204 |
| `GET /auth/profile` | U | `{id, email, name, roles}` |
| `PATCH /auth/profile` | U | `{name}` |
| `PUT /auth/password` | U | `{currentPassword, newPassword}` → `{user, accessToken}` và cookie mới; đóng mọi phiên khác |
| `DELETE /auth/profile` | U | `{password}` → 204 |

Giới hạn theo IP: 10 lần sai mật khẩu mỗi 15 phút, 20 lần đăng ký mỗi giờ, 5 yêu cầu quên mật khẩu mỗi 15 phút. Mỗi tài khoản nhận tối đa một email đặt lại mỗi phút.

## Catalog

| Endpoint | Quyền | Ghi chú |
|---|---|---|
| `GET /products` | K | `q, categoryId, brandId, tryOnType, tryOn, featured, sort=newest\|price_asc\|price_desc`. `q` tìm trong tên, thương hiệu và danh mục, không phân biệt dấu. `categoryId` gồm cả danh mục con. `tryOn=true` lấy mọi sản phẩm thử ảo được, `tryOnType` lấy một loại |
| `GET /products/:id` | K | Nhận UUID hoặc slug. Gồm màu, SKU, ảnh, thành phần, hướng dẫn. Mỗi SKU có `price` đã tính và `inStock`, không có số tồn kho |
| `GET /products/:id/shades` | K | `[{id, code, name, hexColor, finish, coverage}]` |
| `GET /products/:id/reviews` | K | Chỉ đánh giá đã duyệt. Danh sách có thêm `averageRating`, mỗi mục có `authorName` |
| `GET /categories`, `GET /brands` | K | Chỉ trả mục đang có sản phẩm bán |

Ảnh trả về dạng `url`, không trả `storageKey`. Không trả `deletedAt` hay trạng thái nội bộ.

## Virtual Try-On

Việc nhận diện và tô màu chạy trong trình duyệt, nên API chỉ ghi nhận phiên và lưu ảnh khi được đồng ý.

| Endpoint | Quyền | Mô tả |
|---|---|---|
| `POST /tryon/sessions` | K | `{shadeId}` → 201 `{id, status: "PROCESSING"}`. Server tự suy ra sản phẩm, từ chối màu ngừng bán |
| `PATCH /tryon/sessions/:id` | K | `{status: "SUCCEEDED", durationMs?, metadata}` hoặc `{status: "FAILED", errorCode, metadata}`, với `metadata = {source: "UPLOAD" \| "CAMERA"}`. Trả 204. Chỉ đổi được một lần, lần sau nhận 409. Trường lạ bị từ chối. `durationMs` là thời gian phân tích ảnh, bỏ trống khi chỉ đổi màu |
| `PUT /tryon/sessions/:id/consent` | U | `{storeInput, storeResult, consentVersion}` |
| `PUT /tryon/sessions/:id/input` | U | Body nhị phân, tối đa 10 MB. Cần `storeInput` |
| `POST /tryon/sessions/:id/results?intensity=0.6` | U | Body nhị phân, tối đa 5 MB. Cần `storeResult` |
| `GET /tryon/sessions` | U | Lịch sử của tôi |
| `GET /tryon/sessions/:id` | U | Chi tiết phiên và kết quả |
| `DELETE /tryon/sessions/:id` | U | Xóa một phiên và ảnh |
| `DELETE /tryon/sessions` | U | Xóa toàn bộ lịch sử và ảnh |
| `GET /tryon/results` | U | Kết quả đã lưu, kèm `imageUrl` có hạn 5 phút |
| `DELETE /tryon/results/:id` | U | Xóa một kết quả |

Ảnh nhận `image/jpeg`, `image/png`, `image/webp`, kiểm tra bằng chữ ký file chứ không tin header. Phiên tạo khi đã đăng nhập chỉ chủ sở hữu được sửa.

Tương ứng với endpoint trong yêu cầu ban đầu:

| Yêu cầu | Thiết kế |
|---|---|
| `/api/tryon/upload` | `PUT .../input` và `POST .../results` |
| `/api/tryon/process` | Chạy ở client; trạng thái báo qua `PATCH /tryon/sessions/:id` |
| `/api/tryon/:id` | `GET /tryon/sessions/:id` |

## Yêu thích và đánh giá

| Endpoint | Quyền |
|---|---|
| `GET /favorites`, `GET /favorites/ids`, `PUT /favorites/:productId`, `DELETE /favorites/:productId` | U |
| `GET /reviews/mine` | U |
| `POST /reviews` `{productId, rating, body?}` | U |
| `PATCH /reviews/:id`, `DELETE /reviews/:id` | Chủ sở hữu |

Sửa đánh giá sẽ đưa về trạng thái chờ duyệt.

## Thông báo

Quyền U. `GET /notifications` trả thêm `unread`, số thông báo chưa đọc. `PATCH /notifications/:id` `{read: true}` đánh dấu một thông báo, `PATCH /notifications` `{read: true}` đánh dấu tất cả.

Loại: `POST_PUBLISHED`, `POST_HIDDEN`, `POST_COMMENTED`, `COMMENT_HIDDEN`. Bình luận mới trên cùng một bài được gộp tới khi người nhận đọc.

## Community

| Endpoint | Quyền |
|---|---|
| `GET /posts?kind=ARTICLE\|COMMUNITY`, `GET /posts/:id` | K, nhận UUID hoặc slug. Người đăng nhập nhận thêm `liked`; người đăng xem được bài chưa duyệt của mình |
| `GET /posts/mine` | U, bài cộng đồng của mình ở mọi trạng thái |
| `POST /posts` `{body, title?}` | U |
| `PATCH /posts/:id`, `DELETE /posts/:id` | Chủ sở hữu |
| `GET /posts/:id/comments` | K |
| `POST /posts/:id/comments` `{body}` | U |
| `DELETE /comments/:id` | Chủ sở hữu |
| `PUT /posts/:id/like`, `DELETE /posts/:id/like` | U |
| `POST /reports` `{postId \| commentId \| reviewId, reason}` | U |

Bài mới và bài vừa sửa ở trạng thái `PENDING` tới khi được duyệt. Bình luận hiện ngay. Đính kèm kết quả thử (`tryOnResultId`, phải thuộc người đăng) sẽ có cùng với tính năng lưu kết quả.

## Beauty Assistant

`POST /assistant/messages` `{messages: [{role, content}]}` → `{reply, products: [...]}`. Quyền K, có giới hạn tần suất và độ dài. Hội thoại không được lưu.

## Admin

Mọi endpoint yêu cầu vai trò ADMIN, kiểm tra ở router `/admin`. Giá trị trùng (đường dẫn, SKU, mã màu) trả 409.

| Endpoint | Mô tả |
|---|---|
| `GET /admin/dashboard?from` | Số người dùng, sản phẩm đang bán, đánh giá và bài cộng đồng chờ duyệt, báo cáo chưa xử lý; lượt thử, tỷ lệ thành công, 5 sản phẩm và 5 màu được thử nhiều nhất từ thời điểm `from` (ISO 8601). Tỷ lệ chỉ tính lần thử đã kết thúc |
| `GET, POST /admin/products`, `GET, PATCH /admin/products/:id` | Lọc theo `q`, `status`. Lưu trữ bằng `status: "ARCHIVED"`, không có xóa. `ingredients` là mảng tên theo thứ tự, thay toàn bộ khi sửa |
| `POST /admin/products/:id/shades`, `PATCH /admin/shades/:id` | Ngừng bán bằng `isActive: false` |
| `POST /admin/products/:id/variants`, `PATCH /admin/variants/:id` | |
| `POST /admin/products/:id/images`, `PATCH, DELETE /admin/images/:id` | Body nhị phân khi tạo. Chưa làm, cần Cloudinary |
| `GET, POST, PATCH, DELETE /admin/categories`, `/admin/brands` | 409 nếu còn sản phẩm. Danh mục có tối đa hai cấp |
| `GET /admin/users`, `PATCH /admin/users/:id` | Tìm theo `q`. `{status?, roles?}`, không áp dụng cho chính mình. Khóa tài khoản sẽ đóng mọi phiên của người đó |
| `GET /admin/reviews`, `PATCH /admin/reviews/:id` | Duyệt hoặc ẩn |
| `GET, POST /admin/posts`, `GET, PATCH, DELETE /admin/posts/:id` | Soạn Beauty Tips: `{title, slug, body, status}`, `body` là văn bản thuần, `PENDING` là bản nháp. |
| `GET /admin/community-posts?status`, `PATCH /admin/community-posts/:id` | `{status, updatedAt}`, `updatedAt` là giá trị vừa đọc. 409 nếu bài đã bị sửa từ lúc đó |
| `PATCH /admin/comments/:id` | Ẩn hoặc hiện |
| `GET /admin/reports`, `PATCH /admin/reports/:id` | `{status}`: `RESOLVED` ẩn nội dung và đóng mọi báo cáo về nó, `DISMISSED` chỉ bỏ qua báo cáo này |

## Giỏ hàng và đơn hàng

Chưa thiết kế endpoint, chờ chốt phạm vi.
