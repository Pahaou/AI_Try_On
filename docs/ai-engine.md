# AI Engine

Package TypeScript chạy trong trình duyệt, không biết gì về React, API hay database. Frontend đưa ảnh và thông số màu vào, nhận ảnh kết quả hoặc mã lỗi.

## Interface

```ts
interface TryOnEngine {
  init(onProgress?: (ratio: number) => void): Promise<void>;
  analyze(image: ImageBitmap | HTMLVideoElement): Promise<Analysis>; // ném TryOnError
  render(analysis: Analysis, layer: MakeupLayer): ImageData;
  dispose(): void;
}

type MakeupLayer = {
  type: 'LIPSTICK' | 'BLUSH' | 'EYESHADOW' | 'FOUNDATION';
  hexColor: string;
  finish: 'MATTE' | 'SATIN' | 'GLOSS' | 'SHIMMER';
  coverage: number;  // từ product_shades
  intensity: number; // từ thanh trượt, 0..1
};
```

`analyze` chậm và chạy một lần mỗi ảnh. `render` nhanh và chạy mỗi khi đổi màu hoặc cường độ. Banuba hoặc Perfect Corp sau này là một lớp khác cùng cài đặt `TryOnEngine`.

## Quy trình Lipstick

1. **Chuẩn hóa.** Đọc ảnh theo hướng EXIF, thu cạnh dài về tối đa 1600 px.
2. **Nhận diện.** MediaPipe Face Landmarker trả 478 điểm và ma trận tư thế.
3. **Kiểm tra chất lượng.** Đúng một khuôn mặt, đủ lớn, không quá nghiêng, đủ sáng, không quá mờ. Không đạt thì dừng với mã lỗi.
4. **Tạo mask môi.** Đa giác viền ngoài trừ viền trong, nên răng và lưỡi không bị tô khi miệng mở.
5. **Loại vùng che khuất.** Model `SelfieMulticlass` phân biệt tóc, da cơ thể (tay) và da mặt. Phần môi bị che được loại khỏi mask; che quá nhiều thì báo lỗi.
6. **Tinh chỉnh viền.** Chế độ ảnh dùng OpenCV GrabCut quanh viền môi rồi làm mềm 1 đến 3 px. Chế độ camera bỏ qua GrabCut để giữ tốc độ và làm mượt landmark giữa các khung hình.
7. **Áp màu trong không gian OKLab:**
   - Thay sắc độ (a, b) của môi bằng sắc độ của son.
   - Độ sáng bằng độ sáng của son cộng chi tiết sáng tối gốc của môi, nhờ đó giữ nếp môi và bóng đổ.
   - Hòa trộn với ảnh gốc theo `mask × intensity × coverage`.
8. **Chất son.** Lì giảm vùng phản sáng, bóng tăng phản sáng đã có sẵn trên môi. Không vẽ thêm điểm sáng giả.
9. **Ghép.** Chỉ ghi pixel trong mask. Mọi pixel khác giữ nguyên byte gốc.

Vùng môi chỉ vài chục nghìn pixel nên tính trên CPU bằng Canvas `ImageData` là đủ, và kiểm thử được bằng Node. Foundation phủ cả mặt có thể cần WebGL; quyết định khi có số đo.

### Ánh sáng và màu da

Không suy ra độ sáng của ảnh từ độ sáng của da. Cách đó coi da sẫm là ảnh thiếu sáng và làm sai màu son trên người da sẫm. Ánh sáng được ước lượng từ nguồn không phụ thuộc màu da, như lòng trắng mắt khi nhìn thấy được, hoặc giữ nguyên nếu không đủ tin cậy.

## Các loại tiếp theo

| Loại | Vùng | Điểm khó |
|---|---|---|
| Blush | Má theo landmark, viền mềm rộng | Không tràn lên mũi, tóc, quầng mắt |
| Eyeshadow | Giữa mí mắt và chân mày | Mắt nhắm, mí lót, kính; hiệu ứng nhũ |
| Foundation | Lớp da mặt trừ mắt, môi, chân mày | Giữ lỗ chân lông, viền hàm và tóc; dễ bị hiểu là làm trắng da |

## Mã lỗi

| Mã | Hướng dẫn cho người dùng |
|---|---|
| `FACE_NOT_FOUND` | Chọn ảnh thấy rõ khuôn mặt |
| `MULTIPLE_FACES` | Dùng ảnh chỉ có một người |
| `FACE_TOO_SMALL` | Đến gần hơn |
| `POSE_TOO_ANGLED` | Nhìn thẳng vào camera |
| `IMAGE_TOO_DARK`, `IMAGE_BLURRY` | Tăng ánh sáng, giữ máy chắc |
| `REGION_OCCLUDED` | Bỏ tay hoặc tóc khỏi vùng trang điểm |
| `CAMERA_UNAVAILABLE` | Cấp quyền camera hoặc tải ảnh lên |
| `MODEL_LOAD_FAILED` | Kiểm tra mạng và thử lại |

Có lỗi thì không có ảnh kết quả. Không có nhánh nào trả ảnh thay thế.

## Ngưỡng chất lượng

Số dưới đây là mục tiêu ban đầu, chưa phải kết quả đo. Prototype sẽ xác nhận hoặc điều chỉnh, và thay đổi phải được ghi lại.

| Chỉ số | Mục tiêu |
|---|---|
| Pixel ngoài mask khác ảnh gốc | 0 |
| IoU mask môi so với nhãn vẽ tay | Trung vị ≥ 0,90; không nhóm tông da nào dưới 0,85 |
| Giữ texture: tương quan chi tiết sáng tối trước và sau | ≥ 0,90 |
| Sai lệch màu ΔE2000 ở cường độ 100%, ảnh sáng trung tính | Trung vị ≤ 6 |
| Thời gian xử lý ảnh sau khi model đã tải | p95 ≤ 2 giây |
| Camera trên điện thoại tầm trung | ≥ 20 khung hình/giây |

Bộ ảnh đánh giá cần giấy phép rõ ràng, phủ nhiều tông da, giới tính, độ tuổi, góc mặt, ánh sáng, miệng mở và đóng, có râu. Ảnh không được commit nếu giấy phép không cho phép.

## Lưu ý kỹ thuật

- Model và WASM tự host cùng website, không tải từ CDN bên ngoài.
- Safari trên iOS từng có lỗi xáo trộn chỉ số lớp của Image Segmenter khi chạy GPU ([mediapipe#6142](https://github.com/google-ai-edge/mediapipe/issues/6142)). Dùng CPU cho model này trên iOS.
- Hình xem trước của camera được lật gương bằng CSS. Dữ liệu đưa vào engine không lật.
- Landmark và ảnh không được ghi log hay gửi về server.

## Tham khảo

- [Face Landmarker cho web](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker/web_js)
- [Image Segmenter](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter)
