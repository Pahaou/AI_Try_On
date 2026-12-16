import type { TryOnErrorCode } from '@beauty-tryon/ai-engine';

export type StudioErrorCode =
  | TryOnErrorCode
  | 'INVALID_IMAGE'
  | 'FILE_TOO_LARGE'
  | 'CAMERA_DENIED'
  | 'CAMERA_UNAVAILABLE'
  | 'UNKNOWN';

export const ERROR_MESSAGES: Record<StudioErrorCode, { title: string; hint: string }> = {
  FACE_NOT_FOUND: { title: 'Không tìm thấy khuôn mặt', hint: 'Chọn ảnh thấy rõ cả khuôn mặt, không đeo khẩu trang.' },
  MULTIPLE_FACES: { title: 'Có nhiều khuôn mặt trong ảnh', hint: 'Chọn ảnh chỉ có một người.' },
  FACE_TOO_SMALL: { title: 'Khuôn mặt quá nhỏ', hint: 'Đến gần camera hơn hoặc cắt ảnh sát khuôn mặt.' },
  POSE_TOO_ANGLED: { title: 'Khuôn mặt nghiêng quá nhiều', hint: 'Nhìn thẳng vào camera rồi chụp lại.' },
  IMAGE_TOO_DARK: { title: 'Ảnh quá tối', hint: 'Chụp ở nơi sáng hơn, tốt nhất là quay mặt về phía cửa sổ.' },
  IMAGE_BLURRY: { title: 'Ảnh bị mờ', hint: 'Lau ống kính, giữ máy chắc rồi chụp lại.' },
  MODEL_LOAD_FAILED: { title: 'Chưa tải được bộ nhận diện khuôn mặt', hint: 'Kiểm tra kết nối mạng rồi thử lại.' },
  INVALID_IMAGE: { title: 'Không đọc được tệp này', hint: 'Chọn ảnh JPEG, PNG hoặc WebP.' },
  FILE_TOO_LARGE: { title: 'Ảnh lớn hơn 10 MB', hint: 'Chọn ảnh có dung lượng nhỏ hơn.' },
  CAMERA_DENIED: {
    title: 'Chưa được phép dùng camera',
    hint: 'Cho phép camera trong phần cài đặt trang của trình duyệt, hoặc tải ảnh lên.'
  },
  CAMERA_UNAVAILABLE: { title: 'Không mở được camera', hint: 'Đóng ứng dụng khác đang dùng camera, hoặc tải ảnh lên.' },
  UNKNOWN: { title: 'Đã xảy ra lỗi khi xử lý ảnh', hint: 'Thử lại, hoặc chọn ảnh khác.' }
};
