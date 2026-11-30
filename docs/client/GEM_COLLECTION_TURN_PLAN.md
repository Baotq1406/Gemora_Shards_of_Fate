# Gemora · Thu ngọc và giải quyết lượt

![Ngọc đặc biệt và dãy hành động sau lần rơi cuối](../previews/board/gem-collection-preview.png)

Ba dấu quét ngang, quét dọc và nổ vùng đã được thay trong bộ icon bàn đấu. Ảnh bên phải minh họa bước giải quyết lượt được đề xuất.

## Nhịp của một lượt

1. Đổi chỗ hai ngọc trong 200 ms. Nước đi sai trả về trong 150 ms.
2. Ngọc khớp sáng lên trong 75–90 ms rồi vỡ. Sau cú vỡ 105 ms, ngọc phía trên bắt đầu rơi. Mảnh vỡ tồn tại 210–280 ms và rơi bù kéo dài khoảng 240–372 ms tùy số hàng. Các mốc này đã áp dụng trên client.
3. Trong các đợt vỡ và rơi, cộng số viên thực sự bị xóa vào bộ đếm của lượt. Đề xuất đặt các biểu tượng nhỏ bên cạnh thông tin pha của bàn, cập nhật một lần cho mỗi đợt vỡ. Pet và đối thủ đứng chờ, thanh tài nguyên giữ giá trị đầu lượt.
4. Sau khi bàn ổn định, phủ lớp tối khoảng 65% lên riêng lưới. Đưa những loại ngọc đã thu vào giữa bàn theo thứ tự xuất hiện đầu tiên. Trong cùng đợt, duyệt ô từ trên xuống dưới, trái sang phải. Mỗi loại xuất hiện một lần kèm tổng số lượng. Đầu lượt không dành chỗ cho loại có số lượng bằng 0.
5. Làm sáng biểu tượng đang xử lý, phát động tác của pet và cập nhật đúng thanh ở thời điểm trúng đòn hoặc nhận tài nguyên. Mỗi biểu tượng dùng khoảng 350–500 ms, chuyển tiếp khi hiệu ứng hoàn tất. Các nhóm đã xử lý giảm độ sáng. Trên màn 360 px, năm nhóm vừa trong một hàng bằng cách dùng biểu tượng 22–26 px và số lượng.
6. Kết thúc dãy, làm sáng bàn trong 160–200 ms rồi xử lý lượt địch nếu còn đối thủ. Mở điều khiển khi lượt kết thúc. Với Motion Off hoặc reduced motion, áp dụng cùng sự kiện và hiện kết quả bằng số, bỏ thời gian chờ hoạt ảnh.

## Luật đề xuất

| Ngọc thu được | Một hành động cho tổng n viên |
| --- | --- |
| Kiếm | Một đòn có sức mạnh cơ sở bằng ATK × n / 3, áp dụng tương khắc và phòng thủ một lần cho đòn này. |
| Tim | Hồi cho pet đang đánh tối đa 2% HP tối đa × n, giới hạn ở lượng HP còn thiếu. |
| Khiên | Thêm 3% HP tối đa × n vào khiên, giới hạn tổng khiên ở 30% HP tối đa. |
| Mana | Cộng 6 × n, giới hạn 100. |
| Nộ | Cộng 8 × n cho đội, giới hạn 100. Ultimate sáng lên khi đủ nộ. |

Ví dụ, hai đợt mỗi đợt thu ba kiếm cho một đòn có sức mạnh cơ sở 200% ATK. Do phòng thủ và làm tròn áp dụng theo đòn, sát thương có thể khác hai đòn 100% ATK của bản hiện tại. Các kỹ năng dùng mana và Ultimate tiếp tục dùng lệnh của người chơi. Nếu HP hoặc mana đã đầy, hiện “Full” cho biểu tượng đó. Nếu đòn kiếm hạ địch cuối, hoàn tất các mục hỗ trợ đã thu rồi mới hiện kết quả thắng.

## Thứ tự triển khai

1. **Game-core.** Trong `clearWave`, giữ việc tính tập ô xóa và sinh ngọc đặc biệt, ghi số lượng từng loại vào bộ đếm của lượt. Mỗi ô bị nhiều hiệu ứng quét qua chỉ tính một lần trong đợt đó. Ô giữ lại để sinh ngọc đặc biệt và thân Prism không được tính là tài nguyên. Các viên màu bị Prism hoặc nổ vùng xóa được tính theo loại thật. Sau vòng cascade của `swapTiles`, phát từng bước hành động với số ngọc thu, mục tiêu, giá trị thực nhận và trạng thái sau hành động. Ghi số liệu phòng tập đúng một lần ở bước này.
2. **Game-client.** Dùng chung bộ icon ngọc hiện có cho bộ đếm và dãy giữa bàn. Phát vỡ và rơi ở bước thu. Dời animation đánh, hồi phục và thay đổi HUD sang bước hành động. Giữ pet, mục tiêu, thanh HP/mana/nộ sáng khi che lưới. Khóa thao tác đổi ngọc đến cuối lượt, cho phép tắt Motion giữa chừng.
3. **Kiểm thử.** Đối chiếu một combo nhiều đợt cùng loại, Prism, vùng xóa chồng nhau, ô sinh ngọc đặc biệt, các giới hạn tài nguyên và đòn kết liễu nằm giữa dãy. Kiểm tra lượt bị từ chối, tắt Motion giữa dãy, số liệu phòng tập và phát lại lịch sử thao tác trên server. Chạy cùng phiên bản game-core ở client và server vì gộp đòn thay đổi kết quả chiến đấu. Kiểm tra cách đọc dãy năm biểu tượng trên mobile 360 px và máy tính.
