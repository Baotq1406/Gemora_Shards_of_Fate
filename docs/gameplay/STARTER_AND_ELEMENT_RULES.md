# Gem khởi đầu và luật tương khắc

Bản thiết kế ngày 19/11/2026. Yêu cầu đã chốt gồm rồng khởi đầu trong ảnh, hệ Thường trung lập hai chiều, vòng Lửa → Lá → Nước → Lửa và cặp Ánh sáng ↔ Bóng tối. Các hệ số, tên hiển thị và mốc hướng dẫn dưới đây là đề xuất cho lần chơi thử đầu tiên.

## Bản chơi được ngày 22/11/2026

- Tạo hồ sơ sẽ nhận Gem cấp 1. Vào **Team** để xem đội đang ra trận, **Monsters** để xem bộ sưu tập, **Guide** để tra sát thương ở cả hai chiều. Hồ sơ cũ được cấp bù tự động.
- Trong **Adventure → Whispering Woods**, thắng **First footprints** để Lá gia nhập. Sang **Mossy clearing**, đổi từ Gem sang Lá trước khi ghép kiếm để thấy sát thương đổi từ ×1 thành ×1,25 trước Brookbell Frog hệ Nước. Hai thử thách lưu tiến trình theo tài khoản.
- Gem dùng **Crystal Guard** (40 mana, một lần mỗi lượt): nhận **50 giáp** và tăng **35% sát thương đòn đánh thường kế tiếp**. Giáp còn lại và hiệu ứng tăng đòn đánh gắn với Gem, giữ qua lượt và khi đổi pet. Dùng lại hồi phần giáp của skill lên 50 và làm mới hiệu ứng +35%, không cộng dồn. Giáp vẫn bị tiêu hao khi chịu sát thương; giáp tạm từ ngọc/đồng đội chịu sát thương trước và vẫn hết hạn theo luật cũ. Toàn bộ ngọc kiếm thu được sau cascade tạo một đòn đánh, dùng hiệu ứng +35% đúng một lần trước khi tính chí mạng, hệ và DEF. Ghép loại ngọc khác, đổi pet hoặc dùng Ultimate không tiêu thụ hiệu ứng này. **Crystal Rush** giữ nguyên (100 Nộ đội, 320% ATK, hệ Thường). Phòng tập cho chọn Gem và chỉnh hệ hình nhân. Tạo hình Gem và kẻ địch dùng các bản WebP hiện có. Cập nhật skill ngày 01/12/2026.
- Máy chủ kiểm tra lại chuỗi nước đi theo bàn cờ của màn chơi trước khi ghi chiến thắng và phần thưởng. Người chơi có thể thử lưu lại nếu mất kết nối ở màn chiến thắng. Các cuộc chạm trán tiếp theo thuộc phần chiến dịch mở rộng.

## Nhận Gem ở đầu game

Trong **Guide**, người chơi đọc bảng tương khắc sáu hệ và hệ số sát thương theo từng chiều.

- Dùng rồng xanh ngọc, sừng pha lê tím và khăn cam trong ảnh làm **Gem**, nhân vật chính của làng Bến Cỏ. Sảnh hiện gọi tạo hình này là Gemling. Tên hiển thị đề xuất là **Gem**, huy hiệu hệ là **Normal**. Pha lê trên người là đặc điểm tạo hình.
- Khi người chơi xác nhận tên và avatar thành công, máy chủ cấp một Gem cấp 1 miễn phí và đặt Gem vào ô đầu đội hình. Quyền sở hữu gắn với hồ sơ, độc lập với avatar đã chọn. Người chơi có thể vào trận đầu ngay với đội một thành viên.
- Gem là phần thưởng cố định ngoài danh sách 10 loài triệu hồi đã đề xuất. Nhịp nhận đồng đội theo cốt truyện bắt đầu với Lá (Leafwing) ở Khu Rừng Thì Thầm. Đội ba rồng trong phòng tập vẫn có thể dùng để thử kỹ năng.
- Với hồ sơ đã chơi trước bản cập nhật, cấp bù một lần. Nếu đã có đội hình, giữ các ô người chơi đã xếp và đưa Gem vào bộ sưu tập. Ghi nhận lần cấp riêng để đăng nhập lại hoặc gửi lại yêu cầu đều trả về cùng kết quả.

## Bảng hệ số sát thương

Đọc theo **hàng của bên đánh** và **cột của bên chịu đòn**. Mỗi sinh vật có một hệ. Hệ Lá dùng mã `nature` đang có trong dự án. Hệ Thường dùng mã mới `normal`.

| Bên đánh ↓ / Mục tiêu → | Thường | Lửa | Lá | Nước | Ánh sáng | Bóng tối |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Thường | 1 | 1 | 1 | 1 | 1 | 1 |
| Lửa | 1 | 1 | 1,25 | 0,80 | 1 | 1 |
| Lá | 1 | 0,80 | 1 | 1,25 | 1 | 1 |
| Nước | 1 | 1,25 | 0,80 | 1 | 1 | 1 |
| Ánh sáng | 1 | 1 | 1 | 1 | 1 | 1,25 |
| Bóng tối | 1 | 1 | 1 | 1 | 1,25 | 1 |

Nếu một đòn vốn gây 100 sát thương sau phòng thủ, đánh thuận hệ gây 125, đánh ngược vòng Lửa/Lá/Nước gây 80, các ô trung lập gây 100. Cả hai chiều Ánh sáng và Bóng tối đều gây 125. Bất kỳ đòn nào của Gem hoặc nhắm vào Gem đều dùng hệ số 1. Các hiệu ứng phòng thủ, kỹ năng và khiên vẫn hoạt động như thường.

## Áp dụng trên bàn đấu

- Khi ghép kiếm, lấy hệ của rồng đang đánh. Với kỹ năng hoặc tuyệt kỹ gây sát thương, lấy hệ của người thi triển. Khi quái đánh trả, tra bảng theo hệ của quái và hệ của rồng đang chịu đòn. Dùng chung quy tắc cho cả hai phe.
- Mỗi lần gây sát thương chỉ tra hệ một lần cho từng mục tiêu. Nhân lượng sát thương sau phòng thủ với hệ số, sau đó làm tròn xuống một lần. Khi mục tiêu có khiên, trừ khiên trước rồi mới trừ HP. Ví dụ đòn Lửa có sát thương sau phòng thủ là 100 đánh vào mục tiêu Lá còn 30 khiên sẽ làm mất 30 khiên và 95 HP nếu mục tiêu còn đủ máu.
- Ghép tim, tạo khiên, hồi mana và tích Nộ giữ giá trị riêng. Màu quân cờ không quyết định hệ đòn đánh. Một kỹ năng vừa gây sát thương vừa hồi phục chỉ nhân hệ cho phần sát thương.
- Khi chọn mục tiêu, hiện ngay cạnh thanh HP nhãn như **Advantage ×1.25** hoặc **Resisted ×0.80**, kèm mũi tên để người chơi nhận biết trên điện thoại. Với Gem, ghi **Normal · Neutral against all elements** trên thẻ nhân vật. Một đòn trung lập chỉ cần hiện số sát thương.

## Nhịp dạy trong chiến dịch

| Mốc | Người chơi làm gì | Điều cần hiểu |
| --- | --- | --- |
| Rời làng Bến Cỏ | Nhận Gem, xem thẻ hệ Thường, vào trận đầu với một rồng | Gem có thể đánh mọi hệ với sát thương chuẩn |
| Khu Rừng Thì Thầm | Gem gặp Lá. Sau khi Lá gia nhập, đặt một địch hệ Nước ở lượt hướng dẫn và cho người chơi đổi rồng trước khi ghép kiếm | Trên cùng mục tiêu, Gem có hệ số ×1 còn Lá có ×1,25 |
| Lần đầu chạm trán Ánh sáng và Bóng tối với hai hệ đối đầu | Hiện lợi thế khi chọn mục tiêu và khi đối thủ đánh trả | Bên nào ra đòn cũng được cộng sát thương |

## Thứ tự triển khai và nghiệm thu

1. **Luật dùng chung.** Khai báo sáu hệ và một hàm tra bảng trong `packages/game-core`. Bổ sung hệ cho địch, đặt hình nhân luyện tập mặc định là Thường. Tách định danh loài khỏi hệ ở những nơi đang dùng hệ để tìm bộ kỹ năng hoặc hình ảnh, để nhiều loài cùng hệ có thể dùng chiêu riêng.
2. **Quyền sở hữu.** Bổ sung dữ liệu rồng sở hữu, đội hình và bản ghi cấp quà đầu game. Lưu việc tạo hồ sơ, cấp Gem và xếp ô đầu trong cùng giao dịch onboarding. Ràng buộc duy nhất theo hồ sơ và loại quà phải xử lý được cả hai yêu cầu đồng thời. Dùng cùng quy tắc khi cấp bù.
3. **Trải nghiệm.** Đọc đội hình đã lưu khi vào sảnh và chiến dịch. Gắn nhãn hệ ở thẻ Gem và phản hồi khắc chế khi chọn mục tiêu. Cho phép đấu với Gem ngay từ trận đầu và kiểm tra hướng dẫn đổi sang Lá trên di động.
4. **Nghiệm thu.** Kiểm đủ 36 cặp có hướng, gồm 5 ô thuận, 3 ô nghịch và 28 ô trung lập. Thử riêng sát thương nhiều mục tiêu, quái đánh trả, khiên, hồi phục và tài nguyên. Kiểm tra tạo mới, tải lại sau khi mất phản hồi, cấp bù hồ sơ cũ và đăng nhập lại. Mỗi hồ sơ đủ điều kiện nhận đúng một Gem khởi đầu.
