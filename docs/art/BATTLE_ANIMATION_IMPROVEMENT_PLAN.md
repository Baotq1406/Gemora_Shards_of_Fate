# Kế hoạch cải thiện animation chiến đấu

Ngày 18/11/2026. Đã triển khai cho ba pet trên màn Practice.

Cập nhật ngày 11/12/2026. Practice và PvE hiện dùng chân dung khi chờ. Script đóng gói xuất clip đánh, Skill, Ultimate và chân dung tĩnh cho pet, cùng atlas đánh của quái. Các số liệu bên dưới ghi lại bản triển khai tháng 11. [Chi tiết dọn atlas idle](UNUSED_ASSET_CLEANUP_PLAN.md).

## Bản đã triển khai

Emberhorn, Coralfin và Leafwing dùng bốn pose gốc riêng cho từng pet. Công cụ đóng gói căn chân, nội suy độ nghiêng thân và đường mắt giữa các pose để xuất 16 frame idle, 12 attack, 12 skill và 20 Ultimate cho mỗi pet. Master nằm trong `assets/source/battle`. Có thể đóng gói lại bằng `node scripts/package-battle-clips.mjs` rồi chạy `npm run assets:build`.

Mười lăm file WebP gồm atlas và ảnh đứng có tổng dung lượng 2.699.984 byte. Bốn atlas đủ bốn động tác của một pet chiếm khoảng 15 MiB pixel RGBA khi giải mã. Bộ phát tải clip theo hành động, tải trước idle của pet được chọn khi đổi và bỏ tham chiếu các clip của pet rời sân.

Trên Edge headless, kiểm tra ở 1440×960 DPR 1, 390×844 DPR 2 và 360×780 DPR 3 cho thấy số sát thương và flash được thêm cách nhau tối đa 0,1 ms trong cùng lượt cập nhật DOM. Trong mẫu đứng chờ và tung Fire Breath, phân vị 95 của khoảng cách giữa các callback animation là 6,2 ms. Sau 20 lần đổi pet còn một bộ phát idle và không có particle sót. Hiệu năng điện thoại thật cần được đo trên thiết bị.

[Video trước khi sửa](../previews/training/battle-before.webm) · [Video sau khi sửa với ba pet](../previews/training/battle-after.webm)

## 1. Kết quả kiểm tra hiện trạng

- `apps/game-client/src/battle/battle-screen.css`: `b-pet-idle` phát 8 vị trí frame trong chu kỳ 3,6 giây bằng `steps(1, end)`. Frame đầu giữ đến mốc 36%, tương đương khoảng 1,3 giây. Đây là chuyển pose thưa, không phải bằng chứng trình duyệt chỉ render được vài FPS.
- `docs/art/COMPANION_ANIMATION_ASSETS.md`: mỗi atlas hiện có 16 frame, gồm 8 idle và 8 động tác phụ. Tám frame động tác phụ không phải frame trung gian của idle, nên không thể nối cả 16 để tự động có một idle mượt.
- `apps/game-client/src/battle/effects/battle-motion.ts`: tấn công hiện dùng phép dịch chuyển/xoay cả sprite trong 480 ms; projectile bay trong 270 ms. Idle vẫn chạy bên trong chuyển động này. Chưa có clip chiến đấu riêng hoặc mốc phát đạn gắn với pose ra đòn.
- Bộ Emberhorn hiện tại là tư thế ngủ, mắt nhắm, phù hợp Home. Đã kiểm tra trực tiếp atlas; cần một tư thế tỉnh táo dành cho chiến đấu.
- Hàm animation dùng chung `ease-out` cho mọi chuyển động. Nhịp lấy đà, ra đòn và trở về chưa được điều chỉnh độc lập.

Chẩn đoán ban đầu: độ mượt bị hạn chế bởi nhịp đổi pose, thiếu động tác chiến đấu và cách phối hợp các chuyển động. Cần đo thêm frame time trên trình duyệt để xác định có kèm tụt FPS hay không. Tăng số frame hoặc tăng tốc phát đơn thuần không xử lý hết các vấn đề trên.

## 2. Mục tiêu và phạm vi

Ưu tiên `/practice`: pet có tư thế chiến đấu, chuyển động liên tục, ra đòn có lấy đà và hồi tư thế; projectile, số damage và phản ứng người rơm khớp thời điểm chạm. Mở rộng cùng cấu trúc clip cho roster khoảng 10 pet sau khi ba pet hiện tại đạt chất lượng.

Giữ quy tắc đã thống nhất: người rơm HP vô hạn, không đánh trả; số damage đỏ có dấu trừ; knockback nhẹ; không làm tối bàn đấu; Ultimate dùng khi đầy Rage; đổi pet có cooldown ba lượt với công tắc trong Practice; UI tiếng Anh.

Giữ bộ idle Home hiện tại riêng với bộ battle. Chưa cần thêm engine animation hoặc chuyển toàn bộ nhân vật sang skeletal animation.

## 3. Thứ tự triển khai

### Giai đoạn A — Đo và sửa bộ phát

1. Ghi một lượt idle, đánh thường, skill, Ultimate và đổi pet ở desktop/mobile làm mốc so sánh. Đo frame time, tác vụ dài và thời gian decode atlas; phân biệt thiếu pose với tụt FPS thật.
2. Tạo mô tả clip có danh sách frame, thời lượng từng frame, anchor, chế độ loop và các mốc `release`/`impact`/`complete`. Dùng thời gian đã trôi qua để chọn frame, không tăng frame theo số lần callback.
3. Điều khiển các trạng thái `idle`, `attack`, `cast`, `ultimate`, `switch`. Mỗi pet chỉ phát một clip pose tại một thời điểm; idle dừng khi có hành động rồi trở lại pose nghỉ tương thích.
4. Dùng một lịch phát pose chung. Giữ chuyển động vị trí, scale và rotation được nội suy liên tục bởi Web Animations API; đặt easing riêng cho lấy đà, lao tới và trở về.
5. Với atlas cũ, giảm đoạn đứng hình dài và phân bổ lại thời gian để tạo bản so sánh trước/sau. Đây là cải thiện tạm thời; không nhân bản frame và gọi đó là frame mới.
6. Giữ cơ chế dừng khi tab ẩn, tắt hiệu ứng hoặc mở modal; xử lý đúng hủy hành động, resize và đổi pet. Không để sự kiện impact chạy lại hoặc treo khóa thao tác sau khi hủy.

### Giai đoạn B — Bộ battle mẫu cho Emberhorn

Tạo bản thiết kế tư thế tỉnh táo với cùng màu, sừng, cánh, tỷ lệ chibi và đường nét hiện tại. Làm key pose rồi bổ sung các pose trung gian theo đường chuyển động, thay vì tạo nhiều hình độc lập dễ lệch thiết kế.

| Clip | Frame riêng dự kiến | Nhịp phát khởi điểm | Nội dung |
| --- | ---: | --- | --- |
| Idle | 16 | 8–12 frame/giây | Thở nhẹ, mắt mở, chuyển động tai/cánh/đuôi nhỏ; điểm cuối nối đầu |
| Attack | 12 | 24 frame/giây | Lấy đà → ra đòn → hồi tư thế, khoảng 0,5 giây |
| Skill | 12 | 18–24 frame/giây | Tụ lực → phóng kỹ năng → hạ tư thế, khoảng 0,5–0,67 giây |
| Ultimate | 20 | 20–24 frame/giây | Tụ lực rõ hơn, pose đặc trưng, giải phóng lực, hồi tư thế |
| Switch | Không thêm sprite | Nội suy liên tục | Thu hồi và xuất hiện bằng transform/VFX, tải sẵn trước khi đổi |

Ngân sách ban đầu là **60 frame riêng/pet**, 180 frame cho Emberhorn, Coralfin và Leafwing. Nhịp này là điểm bắt đầu để thử trực quan; cho phép hold ngắn ở pose có ý nghĩa, không ép mọi frame cùng thời lượng. FPS của pose độc lập với tốc độ render màn hình.

Chốt chất lượng Idle và Attack của Emberhorn trước, rồi mới hoàn thiện Skill/Ultimate. Giữ cùng điểm tiếp đất, tỷ lệ và góc nhìn; kiểm tra sừng, đuôi, cánh không bị cắt mép. Không căn giữa riêng từng frame vì sẽ làm nhân vật trượt chân. Không dùng hòa trộn mờ hai pose làm giải pháp chính vì dễ tạo bóng kép.

### Giai đoạn C — Khớp cảm giác đánh trúng

- Phát projectile ở mốc `release` của clip, từ vị trí miệng/tay tương ứng với pose.
- Khi projectile chạm, đồng thời bật flash sáng ngắn, số `−damage` và knockback người rơm. VFX chỉ thể hiện kết quả từ game core, không tự tính lại sát thương.
- Người rơm dùng chuyển động quanh chân trụ: nghiêng, nén nhẹ, bật lùi rồi hồi về. Không cần một bộ sprite tấn công hoặc phản công.
- Ultimate có nhịp tụ lực và hiệu ứng riêng, giữ khả năng nhìn rõ board. Điều chỉnh tổng thời lượng để combo nhiều đợt không bị kéo dài quá mức.
- Khi tắt hiệu ứng, áp dụng và hiển thị kết quả ngay; không chờ những mốc animation đã bị hủy.

### Giai đoạn D — Nhân rộng và tối ưu

- Áp dụng cấu trúc clip cho Coralfin và Leafwing, nhưng dùng pose đặc trưng: vây/sóng hồi phục và lá/khiên bảo vệ. Không sao chép chuyển động phun lửa cho cả ba pet.
- Lưu bản gốc, frame đã căn chỉnh trong `assets/source/`; xuất atlas WebP trong `public/art/`. Đăng ký và kiểm tra qua pipeline asset hiện có.
- Đóng gói theo clip để có thể nạp trước bộ cần dùng và giới hạn cache. Nạp sẵn pet sắp ra sân trước khi bắt đầu thu hồi pet hiện tại; khi lỗi tải dùng ảnh đứng, không để nhân vật biến mất.
- Chọn kích thước cell theo kích thước hiển thị và DPR. 256 px/cell là mốc để dự toán, không mặc định đủ nét cho mọi màn hình.
- Với 60 frame/cell 256², đóng gói sát thành các atlas 16/12/12/20 frame cần khoảng **15 MiB RGBA/pet** trước overhead, nếu cùng được decode. Ba pet khoảng 45 MiB; không nạp toàn bộ roster mười pet cùng lúc. Cell 512 px làm số pixel và bộ nhớ tăng bốn lần.
- WebP giảm dung lượng tải; muốn giảm bộ nhớ decode phải giảm kích thước hoặc số atlas đang giữ. Kiểm tra bộ nhớ thực tế và đỉnh sử dụng lúc switch, không coi phép tính RGBA là toàn bộ bộ nhớ trình duyệt.
- Nếu pipeline đóng gói PNG-frame cần Python nhưng môi trường chưa có, bổ sung công cụ đóng gói tương đương trong pipeline Node hiện tại; giữ nguyên lưới và anchor. Chưa tạo lại artwork chỉ để đổi định dạng.

## 4. Tiêu chí nghiệm thu

1. Idle không đứng hình dài ngoài hold có chủ đích; đầu/cuối loop nối tự nhiên. Tỷ lệ cơ thể và điểm tiếp đất ổn định, không nhấp nháy nét giữa các frame.
2. Attack có đủ lấy đà, ra đòn, hồi tư thế. Pet không vừa thở idle vừa chạy clip đánh; Emberhorn không ngủ khi chiến đấu.
3. Damage, flash và recoil bắt đầu cùng sự kiện chạm; kiểm tra ghi hình để phát hiện lệch thời điểm rõ rệt, mục tiêu sai lệch dưới 50 ms.
4. Mục tiêu render 60 FPS trên cấu hình thử được ghi rõ; xác nhận bằng frame-time capture. Kiểm tra thêm thiết bị yếu/mobile thực tế, không cam kết 60 FPS trên mọi thiết bị bằng kết quả desktop giả lập.
5. Thử desktop 1440×960, mobile 390×844 và 360×780; kiểm tra DPR 1/2/3 khi chọn atlas, mép trong suốt và vị trí projectile.
6. Sau 20 lần đổi pet, không tăng liên tục số bộ phát, particle hoặc atlas giữ lại. Resize/tab ẩn/modal/tắt hiệu ứng giữa đòn không làm treo hành động hoặc phát damage lần hai.
7. Các quy tắc Practice, cooldown switch và Ultimate vẫn đúng. Chạy asset check, build, test core liên quan và browser test battle; kiểm tra chuyển động thực tế ngoài kiểm tra tự động.

## 5. Đầu ra dự kiến

- Bộ phát clip chiến đấu có timing và event rõ ràng; dữ liệu clip dùng lại cho các pet sau này.
- Atlas battle và frame nguồn cho ba pet; bộ Home hiện tại vẫn phục vụ Home.
- Bản ghi trước/sau và preview chuyển động Emberhorn, sau đó bản ba pet.
- Báo cáo ngắn về độ mượt, dung lượng tải, bộ nhớ ước tính/đo được và các kiểm tra đã chạy.

Ưu tiên: **đo và sửa playback → Emberhorn Idle/Attack mẫu → Skill/Ultimate và hit → hai pet còn lại → QA và tối ưu**.
