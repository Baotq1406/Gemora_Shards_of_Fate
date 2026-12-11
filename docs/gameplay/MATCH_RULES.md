# Luật ghép ngọc Gemora

Áp dụng cho nước ghép của người chơi trong phòng tập và của cả hai bên trong các trận PvE.

| Kiểu ghép trực tiếp | Cách xử lý |
| --- | --- |
| 3 viên thẳng | Thu 3 viên theo công dụng của từng viên. |
| 4 viên thẳng ngang hoặc dọc | Thu 3 viên. Viên còn lại biến thành ngọc ×2 cùng loại và tiếp tục rơi theo trọng lực. Khi thu ngọc ×2, nhận giá trị của 2 viên thường cùng loại. |
| Chữ T hoặc L | Tạo viên nổ tại giao điểm và kích nổ ngay trong đợt ghép đó. Thu các nhánh đã ghép và vùng 3×3 trong giới hạn bàn cờ. |
| 5 viên trở lên trên một đường thẳng | Kích hoạt Fate Prism ngay, thu mọi viên cùng loại đang có trên bàn, kể cả các viên nằm ngoài đường ghép. |

- Nếu cùng một cụm có cả đường thẳng 5+ và giao điểm, áp dụng Fate Prism. Khi cụm nổ có nhiều giao điểm, chọn một giao điểm theo thứ tự nhận diện cụm.
- Ngọc ×2 ưu tiên xuất hiện tại ô đích của nước đổi chỗ và giữ nguyên công dụng gốc. Viên này được giữ qua đợt tạo ra nó. Một lượt ghép, combo rơi hoặc hiệu ứng thu ngọc sau đó đều có thể thu viên ×2.
- Nếu một nước đồng thời ghép 4 và ghép 5+ cùng loại, Fate Prism thu toàn bộ ngọc loại đó. Ví dụ ở lượt sau, ghép một Kiếm ×2 với hai Kiếm thường sẽ tính thành bốn Kiếm.
- Combo do ngọc rơi tiếp tục thu các viên đủ điều kiện ghép theo giá trị của chúng. Chỉ nước đổi chỗ trực tiếp tạo ngọc ×2 mới hoặc kích hoạt hiệu ứng theo hình ghép.
- Khi vùng thu chồng nhau, mỗi ô được xử lý một lần trong cùng đợt. Mỗi đợt thu dùng các viên có sẵn trước khi ngọc mới rơi xuống.
- Pet xử lý lần lượt toàn bộ phần thưởng sau khi bàn đã ổn định. Đổi chỗ sai giữ nguyên lượt và trạng thái bàn.
- Nếu bàn hết nước, bộ nạp thử đổi loại một viên vừa rơi. Bàn chỉ xáo lại nếu vẫn chưa có nước đi. Các viên đặc biệt từ trạng thái cũ vẫn dùng hiệu ứng gốc.
- Trong **Practice → Team & targets → Practice board**, chọn bài ghép 4 ngang, 4 dọc, T/L hoặc Fate Prism để thử.

## Đồng hồ lượt PvE

Mỗi lượt người chơi có 45 giây. Nếu hết giờ mà chưa có nước ghép hợp lệ hoặc hành động tiêu lượt, người chơi mất lượt và quái bắt đầu lượt của mình. Chọn ngọc dở dang, ghép sai và hiệu ứng trả ngọc đều tính vào thời gian lượt. Một nước ghép hợp lệ đã được chấp nhận trước hạn sẽ xử lý hết combo. Practice có thời gian không giới hạn.

## Phạm vi AI

Toàn bộ quái Map Thiên Nhiên dùng cùng luật ghép với người chơi. Độ khó AI chỉ thay đổi cách chọn nước. Khi quái thu ngọc ×2 đã có trên bàn, nó nhận hai đơn vị như người chơi.

Mọi quái chấm Tim theo lượng HP phục hồi thực tế và ưu tiên hơn cho phần HP phục hồi dưới ngưỡng 40% máu tối đa. Khi đầy máu, phần hồi phục có giá trị 0. Một nước ghép Tim vẫn có thể được chọn nếu hiệu ứng ghép thu thêm tài nguyên hoặc giảm nguy cơ phản công.

- Màn 1–4 dùng AI B. Nó mô phỏng những viên đang thấy, tính lợi ích thực nhận và để trống các ô cần ngọc mới.
- Màn 5–10 dùng AI C. Nó giữ tối đa ba nước ứng viên và có thể dành một chỗ cho nước giảm nguy cơ phản công. Mỗi ứng viên thử ba mẫu ngọc rơi độc lập với trận thật. Điểm nước đi bằng lợi ích trung bình của quái trừ 0,35 lần lợi ích trung bình của nước đáp tốt nhất của pet trong từng mẫu.
- Quái báo `Enemy Turn` và viền sáng hai ô trước khi đổi. Quái nhận phần thưởng sau khi các đợt xóa và rơi đã hoàn tất.
- AI chỉ dự đoán một nước ghép trả đòn. Kỹ năng, Ultimate và chủ động đổi pet chưa nằm trong mô hình dự đoán.

Cấu trúc và quy tắc mở rộng được ghi tại [AI README](../../packages/game-core/src/ai/README.md).
