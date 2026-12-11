# Thiết kế lại Practice Setup

Đề xuất cho `/practice` và `/?preview=board`, ngày 10/12/2026. Mục tiêu là để người chơi đổi đội, dựng tình huống thử kỹ năng và nhìn thấy hành động bắt đầu buổi tập ngay cả trên điện thoại.

## Vấn đề trong màn hình hiện tại

- Form đặt 11 thẻ pet trước phần cấu hình. Danh sách chiếm bốn hàng trên lưới ba cột. Người chơi có thể chọn pet thứ tư và chỉ thấy lỗi sau khi bấm **Apply & train**.
- Hành vi đánh trả của mục tiêu nằm trong **Try an equipment set**. Người muốn xem khiên đỡ đòn phải mở phần trang bị để tìm công tắc này. Mở phần đó cũng tạo danh sách chọn set cho cả 11 pet dù chỉ mang tối đa 3.
- **Switch cooldown** xuất hiện cả trong form và trên HUD. Thay đổi trong form tác động ngay, vì vậy bấm **Cancel** sau đó vẫn có thể đã xóa thời gian chờ đổi pet của trận hiện tại.

## Bố cục đề xuất

Đổi tên nút **Team & targets** và tiêu đề hộp thoại thành **Practice Setup**. Dùng một màn hình với trình chọn đội mở theo nhu cầu. Chia thành nhiều tab sẽ dành được nhiều diện tích cho danh sách pet, nhưng khiến người chơi phải đổi qua lại để xem đội cùng mục tiêu trước khi tập. Với giới hạn ba pet, ưu tiên nhìn được cả hai trên cùng màn hình.

| Vị trí | Nội dung người chơi thấy | Tương tác |
| --- | --- | --- |
| **Team** | Tối đa ba ô chân dung có tên, hệ và số lượng đã chọn, ví dụ **Team · 2/3**. Ô đầu đánh dấu **Lead**. | Bấm chân dung để thay pet ở đúng ô, bấm ô trống để thêm. Danh sách 11 pet chỉ mở khi chọn. Hiện vai trò trong danh sách này. Bỏ pet từ đội có 2–3 thành viên. Khi chỉ còn một, người chơi vẫn thay được pet cuối. |
| **Targets** | Hai lựa chọn **Training Dummy** và **Sparring**. Mô tả ngắn của lựa chọn đang bật, tiếp theo là **Count**, **Element** và **Rank**. | Dummy bất tử, đứng yên. Sparring đánh trả và có thể bị hạ. Count dùng nút 1 / 2 / 3. Hệ và hạng dùng danh sách chọn, với hạng hiển thị DEF 0 / 30 / 60. Mọi mục tiêu dùng cùng hạng và hệ như hiện tại. |
| **Board** | Một danh sách chọn trực tiếp, mặc định **Random board**. | Cho chọn bốn bài xếp ngọc có sẵn gồm bốn ngang, bốn dọc, chữ T/L và năm thẳng tạo Fate Prism. Khi bắt đầu bài, bàn tiếp tục gợi ý cặp ngọc đầu tiên. |
| **Advanced** | Thu gọn ban đầu. Dòng tóm tắt ví dụ **75% HP · 50 mana · No sets**. | Chỉnh HP khởi đầu 50 / 75 / 100% và mana 0 / 50 / 100 cho cả đội. Mỗi pet trong đội có một ô chọn bộ trang bị thử +0. Set gắn theo loài pet, kể cả khi thay pet ở cùng một ô. |
| Chân hộp thoại | **Cancel** và **Start new session** luôn trong tầm bấm. | Nút bắt đầu đặt lại bàn, lượt và số liệu buổi tập. **Cancel**, dấu × và Escape ở màn chính bỏ bản nháp và trả focus về nút mở. |

Giữ nền giấy sáng, viền vàng nâu và chân dung hiện có của Training Grounds. Dùng viền chọn kèm dấu tích để nhận biết trạng thái. Bỏ dòng hướng dẫn đổi pet khỏi form vì thao tác đó diễn ra trên bàn đấu.

## Hành vi của bản nháp

- Khi mở form, sao chép đội theo đúng thứ tự, thiết lập mục tiêu, tài nguyên, set và bài xếp của buổi hiện tại. Điều kiện để bắt đầu là 1–3 pet khác nhau. Khi thay ở một ô, đánh dấu các pet đã thuộc ô khác. Giữ nguyên thứ tự các thành viên còn lại khi bỏ một pet.
- Bấm **Back** hoặc Escape trong danh sách chọn pet chỉ quay về bản nháp. Chỉ khi xác nhận **Start new session** mới gọi luồng dựng trận hiện có. Nếu pet bị thay, ô mới lấy set của chính loài đó trong bản nháp hoặc **No set**. Chỉ gửi set của các pet trong đội khi bắt đầu.
- Công tắc **Switch cooldown · 3 turns** trên HUD là nơi đổi luật ngay trong trận. Tắt sẽ xóa thời gian chờ hiện tại, bật lại bắt đầu tính từ lần đổi pet kế tiếp. Phiên mới dùng giá trị hiện hành. **Settings** có biểu tượng bánh răng tiếp tục chứa **Battle motion** và **Show FPS**.
- Lần vào Practice đầu tiên dùng đội Emberhorn, Coralfin, Leafwing cùng các mặc định hiện có. Ví dụ để thử khiên, giữ đội mặc định, chọn **Sparring**, đặt mana 100 và bắt đầu. Đổi sang Leafwing, dùng kỹ năng tạo khiên rồi ghép ngọc để quan sát đòn đánh vào khiên. Đồ thử thuộc buổi tập và độc lập với kho tài khoản.

## Desktop và mobile

- **Desktop:** hộp thoại rộng khoảng 700–760 px khi đủ chỗ. Đội và Board nằm bên trái, Targets ở bên phải. Advanced trải ngang phía dưới. Khi mở trình chọn pet, hiển thị chân dung cỡ nhỏ theo lưới và giữ vị trí cuộn khi quay về.
- **Mobile.** Dùng một cột theo thứ tự Team, Targets, Board, Advanced. Ba ô đội nằm cùng hàng. Đầu và chân hộp thoại cố định trong khung, phần giữa cuộn và chừa khoảng an toàn phía dưới. Vùng bấm mục tiêu tối thiểu 44 px.

## Triển khai và nghiệm thu

1. Tách phần dựng form và quản lý bản nháp khỏi HUD trong `apps/game-client/src/battle/ui/`. Nối sự kiện áp dụng với `battle-screen.ts`. Bộ luật để tạo đội, mục tiêu và bàn mẫu đã có trong game-core và luồng tạo bàn hiện hành.
2. Dựng trình chọn theo ô, chuyển Sparring sang Targets, giới hạn các ô chọn set theo đội và cập nhật CSS riêng cho hộp thoại Practice. Kiểm tra bằng bàn phím, vùng cuộn, focus khi đóng và khi trở về từ danh sách pet.
3. Cập nhật các ca liên quan trong `board.spec.mjs` và `equipment-sets.spec.mjs`. Chạy trên desktop 1280 px và điện thoại 360×640, 390×844. Dùng các trường hợp sau để nghiệm thu.

| Trường hợp | Kết quả cần thấy |
| --- | --- |
| Đội đủ ba pet, thay pet giữa rồi hủy | Đội thật, pet đang ra sân, HP, mana, Rage, lượt, bàn và cooldown giữ nguyên. |
| Đội một pet, thay ở ô Lead rồi bắt đầu | Pet mới ra sân đầu tiên. Không thể chọn trùng một loài ở hai ô. |
| Thử khiên hoặc hiệu ứng bộ đồ | Bật Sparring ngay trong Targets. Mục tiêu có thể đánh vào khiên. Bộ thử đi đúng pet. Standard Dummy vẫn cho thử sát thương liên tục. |
| Chọn ba mục tiêu hệ khác Normal, hạng III và bài Fate Prism | Trận mới có đúng số mục tiêu, hệ, DEF 60 và cặp ngọc gợi ý. Reset dùng lại cấu hình đã áp dụng. |
| Mở Advanced trên điện thoại | Tất cả trường đi tới được bằng cuộn hoặc bàn phím. Hai nút cuối không che trường đang chọn và màn hình không cuộn ngang. |
