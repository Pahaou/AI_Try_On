# Đặc tả chức năng

## Mục tiêu

Người dùng chọn một sản phẩm và màu có thật trong database, đưa ảnh khuôn mặt vào bằng file hoặc camera, xem màu được áp lên đúng vùng, chỉnh cường độ, so sánh trước/sau, rồi tải về hoặc lưu lại. Khuôn mặt không bị đổi hình dạng hay danh tính.

## Vai trò

| Vai trò | Quyền |
|---|---|
| Khách | Xem và tìm sản phẩm, thử mỹ phẩm, tải kết quả về máy |
| USER | Quyền của khách, cộng hồ sơ, yêu thích, đánh giá, lưu kết quả, lịch sử, cộng đồng |
| ADMIN | Quản lý catalog, người dùng, nội dung, xem thống kê |

Khách không lưu được ảnh lên hệ thống. Lưu ảnh cần tài khoản để có người sở hữu và có quyền xóa.

## Module 1: Authentication

- Đăng ký bằng email, mật khẩu (tối thiểu 8 ký tự) và tên. Email không phân biệt hoa thường và là duy nhất.
- Đăng nhập trả access token ngắn hạn và refresh token. Sai email hay sai mật khẩu đều trả cùng một thông báo.
- Đăng xuất thu hồi refresh token.
- Quên mật khẩu luôn trả cùng một phản hồi, dù email có tồn tại hay không. Liên kết đặt lại dùng một lần và hết hạn sau 30 phút.
- Đặt lại mật khẩu thu hồi mọi phiên đăng nhập.
- Cập nhật tên, đổi mật khẩu, xóa tài khoản.
- Tài khoản ADMIN đầu tiên được tạo bằng seed, lấy thông tin từ biến môi trường.

## Module 2: Homepage

Header, hero, danh mục, sản phẩm nổi bật (`is_featured`), sản phẩm mới nhất, giới thiệu Try-On, Beauty Tips (bài viết `ARTICLE`) và footer. Mọi dữ liệu lấy từ API. Khu vực không có dữ liệu thì ẩn đi.

"Bộ sưu tập mới" là các sản phẩm mới nhất. Nếu cần bộ sưu tập có tên và ảnh bìa riêng, phải thêm bảng `collections`.

## Module 3: Sản phẩm

- Danh sách có phân trang; tìm kiếm, lọc theo danh mục, thương hiệu, loại try-on; sắp xếp theo mới nhất, giá tăng, giá giảm. Trạng thái bộ lọc nằm trên URL để chia sẻ được.
- Tìm kiếm không phân biệt dấu: "son moi" phải ra "Son môi".
- Trang chi tiết gồm ảnh, giá, bảng màu, phiên bản (SKU), thành phần, hướng dẫn sử dụng, đánh giá và nút thử ngay với màu đang chọn.
- Chỉ sản phẩm có `tryon_type` mới hiện nút thử.
- Mỗi người đánh giá một sản phẩm một lần (1 đến 5 sao). Đánh giá chờ duyệt trước khi công khai.

## Module 4: AI Virtual Try-On

Luồng chính:

1. Chọn sản phẩm và màu, từ trang chi tiết hoặc ngay trong trang thử.
2. Tải ảnh (JPEG, PNG, WebP, tối đa 10 MB) hoặc bật camera. Camera chỉ bật khi người dùng bấm.
3. Hệ thống kiểm tra ảnh: có đúng một khuôn mặt, đủ lớn, đủ sáng, không quay quá nghiêng.
4. Áp màu và hiển thị. Đổi màu hoặc cường độ cập nhật ngay, không nhận diện lại.
5. So sánh trước/sau bằng thanh trượt.
6. Tải về máy, hoặc lưu vào tài khoản sau khi đồng ý.

Tiêu chí nghiệm thu:

- Màu đến từ `product_shades` trong database.
- Pixel nằm ngoài vùng trang điểm giống hệt ảnh gốc.
- Khi miệng mở, răng và lưỡi không bị tô.
- Nhận diện thất bại thì hiện lý do và cách khắc phục, không hiện ảnh kết quả.
- Không có request mạng nào chứa ảnh trước khi người dùng bấm lưu.

Thứ tự: Lipstick trước. Blush, Eyeshadow, Foundation làm sau khi Lipstick đạt ngưỡng chất lượng trong [ai-engine.md](ai-engine.md).

## Module 5: AI Beauty Assistant

- Tư vấn sản phẩm, màu sắc và cách dùng, chỉ dựa trên sản phẩm `ACTIVE` trong database.
- Mỗi gợi ý kèm liên kết tới sản phẩm thật. Không tìm thấy thì nói không có.
- Không chẩn đoán bệnh da, không nhận ảnh khuôn mặt, không lưu hội thoại.

## Module 6: Hồ sơ người dùng

Thông tin cá nhân, sản phẩm yêu thích, lịch sử thử, kết quả đã lưu. Xóa được từng mục hoặc toàn bộ. Xóa kết quả phải xóa cả ảnh trên Cloudinary.

## Module 7: Admin

- Tổng quan: số người dùng, sản phẩm, lượt thử, tỷ lệ thử thành công, top sản phẩm và màu được thử, nội dung chờ duyệt.
- Quản lý sản phẩm, danh mục, thương hiệu, màu, phiên bản, ảnh, người dùng, đánh giá, bài viết, báo cáo.
- Danh mục và thương hiệu đang có sản phẩm thì không xóa được. Sản phẩm được lưu trữ (`ARCHIVED`), không xóa cứng.
- Admin không xem được ảnh khuôn mặt riêng tư của người dùng.
- Admin không tự khóa hoặc tự hạ quyền chính mình.

## Module 8: Community

- Đăng bài, bình luận một cấp, thích, báo cáo.
- Chia sẻ kết quả Try-On là hành động riêng và có xác nhận. Hệ thống tạo một bản sao công khai. Xóa bài thì xóa bản sao đó; xóa lịch sử thử không tự xóa bài đã đăng, và giao diện phải nói rõ điều này.
- Bài mới chờ duyệt trước khi công khai. Bình luận hiện ngay và có thể bị ẩn.

## Giỏ hàng và đơn hàng

Database có sẵn `carts`, `cart_items`, `orders`, `order_items`. Danh sách module không mô tả luồng mua hàng, nên giao diện và API chỉ làm sau khi chốt phạm vi.

## Yêu cầu phi chức năng

- **Riêng tư:** mặc định ảnh không rời khỏi thiết bị. Lưu ảnh gốc và lưu ảnh kết quả là hai lựa chọn đồng ý riêng biệt, mặc định tắt.
- **Thời hạn lưu:** ảnh gốc 30 ngày, ảnh kết quả tới khi người dùng xóa. Đây là giá trị đề xuất.
- **Bảo mật:** kiểm tra dữ liệu ở mọi endpoint, giới hạn tần suất, log không chứa token, mật khẩu hay ảnh.
- **Giao diện:** desktop, tablet, mobile; dùng được bằng bàn phím; tương phản WCAG AA; có trạng thái tải, trống và lỗi.

## Ngoài phạm vi

Thanh toán trực tuyến, SaaS nhiều doanh nghiệp, chẩn đoán da, ứng dụng di động gốc.
