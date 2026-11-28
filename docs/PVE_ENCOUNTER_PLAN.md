# Kế hoạch quái PvE cho 50 màn Gemora

Mỗi cột theo thứ tự 10 thử thách hiện có trong `campaign/realms.ts`. Map 1 dùng danh sách đã có. Tên quái thường và elite ở map 2–5 là đề xuất sản xuất. Tên boss giữ theo bản đồ.

| Màn | Whispering Woods | Tideglass Isles | Emberfall Peaks | Dawnspire Sanctuary | Moonveil Hollow |
|---|---|---|---|---|---|
| 1 | Sprout Drake | Pearlfin Minnow | Cinder Pup | Dawn Finch | Dusk Kit |
| 2 | Mossback | Lagoon Crab | Coalback Tortoise | Honeyglow Bee | Glowcap Imp |
| 3 | Rootbridge Beetle | Coralfin Drake | Emberhorn Drake | Suncrest Drake | Moonshade Drake |
| 4 · Elite | Groveheart Stag | Breakwater Ram | Basalt Sentinel | Dawn Sentinel | Duskhorn Stag |
| 5 | Brookbell Frog | Mist Otter | Amber Burrower | Prism Hare | Violet Gecko |
| 6 | Lanternwing Moth | Moonpool Ray | Ashwing Kite | Halo Swift | Whisper Bat |
| 7 | Acorncap | Stream Serpent | Magma Beetle | Ivory Ibex | Crescent Spider |
| 8 · Elite | Briartusk Boar | Reefback Guardian | Caldera Keeper | Halo Gryphon | Eclipse Lynx |
| 9 | Hollow Owl | Cascade Heron | Furnace Salamander | Sunrise Heron | Silvermoon Owl |
| 10 · Boss | Elderbloom | Tidecrown | Cindermaw | Solara | Nyxwing |

## Thứ tự đưa vào game

1. **Chốt map 1 qua demo.** Chọn trực tiếp từng trận bằng **Test all 10** trong Whispering Woods ở bản dev. Dùng Gem, Leafwing và Emberhorn để so sánh đòn trung tính, lợi hệ và bất lợi. Thử màn 3 rồi 4, 7 rồi 8 và 9 rồi 10 để đo bước tăng độ khó. Ghi số lượt, HP còn lại và số lần dùng kỹ năng. HP và ATK hiện là thông số thử nghiệm. Boss map 1 hiện dùng cùng luật giao chiến với quái thường.
2. **Thống nhất dữ liệu trước khi phát hành.** Tạo danh mục encounter dùng chung cho bản đồ, client và server, khóa bằng realmId + stageId. Mỗi mục chứa tên, hệ, cấp độ thường/elite/boss, HP, ATK, seed, sprite và clip. Chốt vị trí bài học khắc hệ trước khi chuyển tài khoản cũ: chiến dịch hiện dùng Brookbell Frog ở màn 2, demo đặt ếch ở màn 5. Giữ quyền sở hữu Leafwing và các phần thưởng đã nhận.
3. **Làm map Nước và Lửa trước.** Mỗi map dựng một trận thường, một elite và boss để thử cơ chế trước khi làm đủ sprite. Đề xuất Tidecrown tạo khiên một lượt theo chu kỳ, Cindermaw báo trước đòn mạnh để người chơi có lượt ghép khiên. Hiển thị trạng thái và số lượt ngay trên HUD, mô phỏng cùng quy tắc trên server.
4. **Làm map Ánh sáng và Bóng tối.** Dùng các màn đầu để dạy quan hệ khắc hai chiều. Đề xuất Solara báo trước lượt hồi HP, Nyxwing luân phiên tấn công thường và đòn bóng tối mạnh. Màn 9 giới thiệu một phần kỹ năng của boss với sát thương thấp hơn. Cân chỉnh cả với đội hệ Thường.
5. **Nối tiến trình thật theo từng map.** Chỉ mở màn tiếp sau khi server xác thực thắng. Qua màn 10 mở map kế. Chơi lại vẫn vào đúng encounter, phần thưởng lần đầu chỉ phát một lần. Test thắng, thua, chơi lại, tải lại trang, tài khoản cũ và gửi lại kết quả. Demo chỉ chạy phía client ở bản dev.
6. **Nghiệm thu asset và chiến đấu.** Ưu tiên silhouette khác nhau trong cùng map, nhất là hai elite và boss. Mỗi quái có ảnh nhận diện, idle và attack cùng điểm neo. Lưu master ở assets/source, xuất WebP theo quy trình dự án. Kiểm tra hình nhỏ trên điện thoại, điểm chạm, đúng mục tiêu khi đổi pet và trả về đúng map sau trận. Chỉ tải asset cần cho màn đang chơi.

## Tiêu chí chốt từng map

Cả 10 nút phải dẫn đến đúng đối thủ và hiển thị đúng hệ, HP, tên trên popup và HUD. Elite 4/8 phải thể hiện thay đổi mà người chơi nhận ra được. Boss có dấu hiệu báo trước và cách đáp trả đã được dạy trong map. Ghi số liệu test trước khi quyết định HP, ATK và phần thưởng cuối cùng.
