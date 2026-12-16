# AI Engine

Package TypeScript chạy trong trình duyệt, không biết gì về React, API hay database. Frontend đưa ảnh và thông số màu vào, nhận ảnh kết quả hoặc mã lỗi.

## Trạng thái

| Phần | Trạng thái |
|---|---|
| Lipstick, Blush, Eyeshadow, Foundation trên ảnh tải lên và camera | Đã duyệt chất lượng, có trên website. Mỗi lần thử một loại |
| Phát hiện vùng bị che (tay, khẩu trang, tóc, kính) | Chưa có, xem "Giới hạn đã biết" |

## Interface

Định nghĩa đầy đủ ở [types.ts](../ai-engine/types.ts).

```ts
const engine = await createTryOnEngine('/mediapipe');   // ném MODEL_LOAD_FAILED
const analysis = await engine.analyze(imageBitmap);     // ném TryOnError
const result = engine.render(analysis, {
  type,                                                 // LIPSTICK, BLUSH, EYESHADOW, FOUNDATION
  hexColor, finish, coverage,                           // từ product_shades
  intensity                                             // từ thanh trượt, 0..1
});
```

`analyze` chậm, chạy một lần mỗi ảnh và tạo mask cho cả bốn loại. `render` nhanh và chạy mỗi khi đổi màu hoặc cường độ. Banuba hoặc Perfect Corp sau này là một lớp khác cùng cài đặt `TryOnEngine`.

`npm run fetch-models --workspace ai-engine` tải model (có kiểm tra checksum) và chép WASM vào `frontend/public/mediapipe`. Thư mục này không nằm trong Git.

## Quy trình

Các loại dùng chung mọi bước, chỉ khác mask (bước 5) và thông số bám màu (bước 6, 7). Dưới đây là Lipstick.

1. **Chuẩn hóa.** Thu cạnh dài về tối đa 1600 px.
2. **Nhận diện.** MediaPipe Face Landmarker trả 478 điểm và ma trận tư thế.
3. **Kiểm tra ảnh.** Đúng một khuôn mặt, đủ lớn, không quá nghiêng, đủ sáng, không quá mờ. Không đạt thì dừng với mã lỗi.
4. **Nhận diện lại** trên ảnh cắt sát mặt từ ảnh gốc, để viền môi chính xác hơn.
5. **Tạo mask môi.** Đa giác viền ngoài trừ viền trong, nên răng và lưỡi không bị tô khi miệng mở. Viền được làm mềm bằng 1% chiều rộng môi.
6. **Áp màu trong không gian OKLab:**
   - Sắc độ của môi được thay bằng sắc độ của son.
   - Mã màu ứng với phần môi được chiếu sáng (bách phân vị 70). Nếp môi và bóng đổ được nhân theo tỷ lệ; phản sáng được cộng thêm.
   - Hòa trộn với ảnh gốc theo `mask × intensity × coverage`.
7. **Chất son.** Lì giảm phản sáng đã có trên môi, bóng thì tăng. Không vẽ thêm điểm sáng giả.
8. **Ghép.** Chỉ ghi pixel trong mask. Mọi pixel khác giữ nguyên byte gốc.

Tính trên CPU bằng Canvas `ImageData`, nên kiểm thử được bằng Node. Foundation phủ cả mặt vẫn chỉ mất khoảng 33 ms (p95, ảnh lớn), nên không cần WebGL trên máy tính. Điện thoại chưa đo.

### Ánh sáng và màu da

Không suy ra độ sáng của ảnh từ độ sáng của da. Cách đó coi da sẫm là ảnh thiếu sáng và làm sai màu son trên người da sẫm. Độ sáng và sắc lệch được ước lượng từ lòng trắng mắt; không thấy đủ lòng trắng (nhắm mắt, đeo kính râm) thì coi là ánh sáng trung tính.

## Blush, Eyeshadow, Foundation

| Loại | Mask | Cách bám màu |
|---|---|---|
| Blush | Hai má, kéo về phía thái dương, viền mềm 5% bề ngang mặt | Đổi sắc da, chỉ áp 35% thay đổi độ sáng vì má hồng là chất trong |
| Eyeshadow | Từ mí trên lên 80% khoảng cách tới chân mày, đậm ở mí và nhạt dần lên trên, trừ mắt và chân mày | Nhũ làm mạnh phần phản sáng có sẵn |
| Foundation | Cả khuôn mặt trừ mắt, chân mày và môi, nhạt dần về 0 ở viền mặt | Thay màu nền của da; nếp, lỗ chân lông và bóng đổ giữ theo tỷ lệ |

Cả ba mask được nhân với **mask da**. Màu da mẫu lấy từ hai má và sống mũi của chính người trong ảnh. Pixel khác màu đó quá nhiều (tóc, râu, gọng kính) bị loại. Da bóng hoặc có hai nguồn sáng thì khoảng chấp nhận tự nới ra.

Foundation không phải bộ lọc làm trắng: kết quả là màu của đúng mã nền đang chọn, kể cả khi mã đó tối hơn da. Chọn mã sáng hơn da nhiều thì mặt sẽ lệch màu với cổ, như ngoài đời.

## Mã lỗi

| Mã | Hướng dẫn cho người dùng |
|---|---|
| `FACE_NOT_FOUND` | Chọn ảnh thấy rõ khuôn mặt |
| `MULTIPLE_FACES` | Dùng ảnh chỉ có một người |
| `FACE_TOO_SMALL` | Đến gần hơn |
| `POSE_TOO_ANGLED` | Nhìn thẳng vào camera |
| `IMAGE_TOO_DARK`, `IMAGE_BLURRY` | Tăng ánh sáng, giữ máy chắc |
| `CAMERA_UNAVAILABLE` | Cấp quyền camera hoặc tải ảnh lên |
| `MODEL_LOAD_FAILED` | Kiểm tra mạng và thử lại |

Có lỗi thì không có ảnh kết quả. Không có nhánh nào trả ảnh thay thế.

## Kết quả đo

### Lipstick

Đo ngày 2026-12-16 bằng `npm run evaluate --workspace ai-engine` trong Chrome. Số liệu và ảnh ghép nằm ở `ai-engine/evaluation/data/report` (chỉ trên máy phát triển).

| Chỉ số | Mục tiêu | Kết quả |
|---|---|---|
| Pixel ngoài mask khác ảnh gốc | 0 | **0** trên mọi ảnh |
| Giữ texture (tương quan chi tiết) | ≥ 0,90 | Đạt 38/39 ảnh synthetic đủ lớn để đo, thấp nhất 0,87 |
| Thời gian mỗi ảnh | p95 ≤ 2 giây | p50 khoảng 80 ms, p95 khoảng 200 ms trên máy tính phát triển |
| Ảnh NASA xử lý được | | 12/12 |
| IoU mask so với nhãn Face Synthetics | ≥ 0,90 | **Không đạt: trung vị 0,68**, precision 0,95, recall 0,72 |
| IoU theo nhóm da tối, giữa, sáng | Không chênh lệch lớn | 0,69, 0,68, 0,68 |

**Vì sao IoU thấp mà không nới viền.** Sai số chủ yếu là thiếu ở viền ngoài. Khi vẽ viền lên ảnh NASA, viền hiện tại bám mép môi nhìn thấy, còn viền nới để khớp nhãn tràn ra da và chân râu. Nhãn synthetic định nghĩa môi rộng hơn, và môi trong ảnh 512 px chỉ rộng khoảng 55 px nên lệch 1 px đã mất nhiều điểm. Đây là đánh giá bằng mắt. Muốn có số tuyệt đối cần nhãn môi vẽ tay trên ảnh thật.

"Da tối" ở bộ synthetic được xếp theo độ sáng của da trong ảnh, nên gồm cả người da sẫm lẫn cảnh thiếu sáng.

### Blush, Eyeshadow, Foundation

Đo ngày 2026-12-17 trên 12 ảnh NASA và 60 ảnh Face Synthetics qua được bước kiểm tra ảnh. Người dùng duyệt cả ba loại cùng ngày. "Lem" là phần mask nằm trên pixel không được gán nhãn da, tính theo trọng số của mask.

| Chỉ số | Blush | Eyeshadow | Foundation |
|---|---|---|---|
| Pixel ngoài mask khác ảnh gốc | **0** | **0** | **0** |
| Lem, trung vị | 0% | 1,9% | 5,6% |
| Lem, p90 | 3% | 13% | 17,8% |
| Lem nhiều nhất vào | Tóc, kính | Chân mày | Tóc |
| Giữ texture trên ảnh NASA, thấp nhất | 1,00 | Vùng quá nhỏ để đo | 0,99 |
| Thời gian tô ảnh lớn, p95 | 10 ms | 5 ms | 33 ms |

Foundation phủ 70% vùng da được gán nhãn (trung vị). Phần còn lại chủ yếu là viền mặt, được làm nhạt có chủ đích.

Hai ảnh có eyeshadow lem trên 85% đều đeo kính, nên nhãn ở vùng mắt là "kính" chứ không phải da. Trên ảnh ghép, màu phủ lên mí phía sau tròng kính.

### Cơ sở của các ngưỡng

| Ngưỡng | Giá trị | Lý do |
|---|---|---|
| Góc quay ngang | 35° | IoU giảm ít tới 40°, giảm rõ sau đó |
| Bề ngang khuôn mặt | 130 px | Từ 130 đến 200 px chất lượng như nhau; không có dữ liệu nhỏ hơn |
| Độ mờ | 0,91 | Mờ bằng 2% bề ngang mặt làm viền lệch 2%, mờ 4% làm lệch 9%. Ngưỡng nằm giữa hai mức |
| Độ tin cậy nhận diện | 0,6 | Mức mặc định 0,5 nhận nhầm kính mũ phi hành gia thành khuôn mặt thứ hai |
| Lòng trắng mắt chuẩn | 0,67 | Trung vị trên ảnh studio. Giảm phơi sáng 2, 4 và 10 lần thì ước lượng trung vị khớp giá trị đúng |

### OpenCV

Đã thử tinh chỉnh viền môi bằng GrabCut: kém hơn ở 33/55 ảnh, tốt hơn ở 5, và cắt mất khóe môi trên ảnh thật. Nó thêm khoảng 2,5 MB tải về sau nén. Blush, Eyeshadow và Foundation cũng không cần tới, nên OpenCV không được đưa vào.

### Giới hạn đã biết

- **Môi bị che:** chưa phát hiện được, nên son có thể bị tô lên tay hoặc khẩu trang. Model phân vùng của MediaPipe có thể giúp nhưng nặng 16 MB, và chưa có ảnh để kiểm chứng.
- **Môi rất mỏng:** viền có thể rộng hơn môi thật một chút.
- **Miệng há rất to:** có thể lem nhẹ vào răng hoặc khoang miệng.
- **Độ sáng lòng trắng mắt** dao động khoảng 15% giữa các ảnh studio, nên độ sáng của son cũng lệch theo.
- **Tóc mái vàng, cam hoặc nâu sáng** gần màu da bị ám màu kem nền. Mask da chỉ dựa vào màu nên không tách được.
- **Mặt có hai nguồn sáng khác màu, hoặc rất tối:** kem nền có thể phủ không đều, vì vùng da lệch màu bị coi là không phải da. Thấy rõ ở 1/12 ảnh NASA khi chọn mã nền sáng hơn da nhiều.
- **Kính, tóc hoặc tay che mặt:** phấn mắt và kem nền có thể bị tô lên vật che nếu màu của nó gần màu da.
- **Phấn mắt trên mắt mí lót hoặc nhắm:** chưa đo riêng.
- **Nhũ:** chỉ làm mạnh phần phản sáng có sẵn, không mô phỏng hạt nhũ.
- **Kem nền không dùng để chọn tông chính xác:** độ sáng phụ thuộc ước lượng ánh sáng ở trên, và cổ, tai không được tô.
- **Màu sản phẩm thật:** chưa kiểm chứng. Cần ảnh swatch của sản phẩm thật.
- Chưa đo trên điện thoại, Safari, Firefox hay ảnh selfie đời thường.

## Bộ ảnh đánh giá

Người dùng đã duyệt cả hai bộ ngày 2026-12-16, với điều kiện dự án là phi thương mại. Ảnh nằm ở `ai-engine/evaluation/data/nasa` và `data/synthetic`, chỉ dùng để đo trên máy phát triển. Không commit, không đưa lên website. Tông da được đo từ pixel của ảnh, không suy ra từ tên hay xuất thân.

**A. Chân dung chính thức của NASA trên Wikimedia Commons**, ghi là Public domain. Ảnh người thật nên không được dùng theo cách ngụ ý họ quảng bá sản phẩm. Không có nhãn môi.

| File trên Commons |
|---|
| [Jessica Watkins Official NASA Portrait in 2021.jpg](https://commons.wikimedia.org/wiki/File:Jessica_Watkins_Official_NASA_Portrait_in_2021.jpg) |
| [Victor Glover official portrait 2020.jpg](https://commons.wikimedia.org/wiki/File:Victor_Glover_official_portrait_2020.jpg) |
| [Mae Jemison - Official portrait of 1987 astronaut candidate.jpg](https://commons.wikimedia.org/wiki/File:Mae_Jemison_-_Official_portrait_of_1987_astronaut_candidate.jpg) |
| [Raja Chari official portrait.jpg](https://commons.wikimedia.org/wiki/File:Raja_Chari_official_portrait.jpg) |
| [Kalpana Chawla, NASA photo portrait in orange suit.jpg](https://commons.wikimedia.org/wiki/File:Kalpana_Chawla,_NASA_photo_portrait_in_orange_suit.jpg) |
| [Anil Menon portrait.jpg](https://commons.wikimedia.org/wiki/File:Anil_Menon_portrait.jpg) |
| [Jonny Kim official portrait.jpg](https://commons.wikimedia.org/wiki/File:Jonny_Kim_official_portrait.jpg) |
| [Frank Rubio official portrait.jpg](https://commons.wikimedia.org/wiki/File:Frank_Rubio_official_portrait.jpg) |
| [Jasmin Moghbeli official portrait.jpg](https://commons.wikimedia.org/wiki/File:Jasmin_Moghbeli_official_portrait.jpg) |
| [Christina Birch portrait.jpg](https://commons.wikimedia.org/wiki/File:Christina_Birch_portrait.jpg) |
| [Nicole Mann Official Portrait (jsc2022e042623 alt).jpg](https://commons.wikimedia.org/wiki/File:Nicole_Mann_Official_Portrait_(jsc2022e042623_alt).jpg) |
| [NASA Administrator Bill Nelson Official Portrait (NHQ202105170001).jpg](https://commons.wikimedia.org/wiki/File:NASA_Administrator_Bill_Nelson_Official_Portrait_(NHQ202105170001).jpg) |

**B. [Face Synthetics](https://github.com/microsoft/FaceSynthetics) của Microsoft**, bản mẫu 100 ảnh. Khuôn mặt do máy dựng, có nhãn môi từng pixel. [Giấy phép](https://github.com/microsoft/FaceSynthetics/blob/main/LICENSE.txt) chỉ cho nghiên cứu phi thương mại và cấm dùng để cải thiện sản phẩm cung cấp cho người khác, nên **phải ngừng dùng và hiệu chỉnh lại các ngưỡng nếu dự án chuyển sang thương mại**.

Đã loại: LaPa và CelebAMask-HQ, vì cũng chỉ cho phi thương mại và là ảnh người thật.

Nhóm A chụp trong studio, nên kết quả không đại diện cho ảnh selfie thiếu sáng, góc nghiêng hay môi bị che.

## Lưu ý kỹ thuật

- Model và WASM tự host cùng website, không tải từ CDN bên ngoài.
- Nếu sau này dùng Image Segmenter: Safari trên iOS từng xáo trộn chỉ số lớp khi chạy GPU ([mediapipe#6142](https://github.com/google-ai-edge/mediapipe/issues/6142)), nên phải dùng CPU.
- Hình xem trước của camera được lật gương bằng CSS. Dữ liệu đưa vào engine không lật.
- Landmark và ảnh không được ghi log hay gửi về server.

## Tham khảo

- [Face Landmarker cho web](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker/web_js)
- [Image Segmenter](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter)
