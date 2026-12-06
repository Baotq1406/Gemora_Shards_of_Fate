# Gemora · Thiết kế lại màn Pets

**Luồng chính** — Chạm **Pets** ở sảnh để thấy các rồng đang sở hữu. Chọn chân dung để mở hồ sơ của đúng con rồng đó. Từ hồ sơ, người chơi có thể xem sáu chỉ số, dùng quả EXP và thay một trong ba món trang bị. [Mở bản mẫu tương tác](../previews/pets-roster.html)

## Vấn đề trong giao diện hiện tại

Khi mở cửa sổ, game tự chọn rồng dẫn đầu. Với Gem và Leafwing trong ảnh, tên mỗi rồng xuất hiện ở cả đội hình lẫn danh sách, trong khi không có chân dung để nhận diện. Nút Save changes chiếm trọn chiều ngang trước khi người chơi thực hiện thao tác nào. Chọn một rồng khi đang sửa vị trí đội còn mang ý nghĩa khác với chọn cùng con rồng đó trong Collection.

## Hai thiết kế tham khảo

| Game | Chi tiết quan sát được | Quyết định cho Gemora |
| --- | --- | --- |
| Honkai: Star Rail | Leveling Guide theo dõi cấp và vật liệu của nhân vật được chọn. Trong phần Relics có thể kiểm tra chỉ số của nhân vật cùng chỉ số trang bị. [HoYoverse, ghi chú phiên bản 3.0](https://hsr.hoyoverse.com/en-us/news/127987?type=activity) | Giữ tên và ảnh rồng khi chọn quả hoặc thử một món đồ. Cho thấy kết quả ngay cạnh hành động xác nhận. |
| Summoners War: Sky Arena | Màn hình xem Rune và Artifact đang gắn có lối mở thông tin của đúng quái, kể cả ở bước chuẩn bị chiến đấu. [Com2uS, cập nhật Monster Info](https://sw.com2us.com/en/skyarena/news/list/5341?category=update&page=1) | Gắn ba ô đồ vào hồ sơ rồng. Nếu người chơi đến từ chuẩn bị PvE, trả họ về đúng màn trước trận cùng thông tin SPD đã cập nhật. |

## 1. Bộ sưu tập

- Tiêu đề **Pets** kèm số rồng sở hữu. Mỗi thẻ ưu tiên tranh idle đang dùng trong game, tên, hệ, số sao nếu có trong catalog, level và nhãn Lead hoặc Reserve. Gem dùng nhãn Starter. Rồng triệu hồi trùng đã đổi thành Long Ấn không tạo thêm thẻ.
- Sắp mặc định theo thứ tự đội hình, tiếp theo theo cấp giảm dần rồi tên. Với hai rồng như ảnh, dùng hai thẻ vừa tay, canh trái, giữ cùng kích thước khi bộ sưu tập tăng. Desktop khoảng 4–5 thẻ một hàng, điện thoại 2; máy rất hẹp ưu tiên tên và level.
- Khi bộ sưu tập lớn, cho tìm theo tên, lọc hệ và sắp theo cấp hoặc sao. Quay về từ hồ sơ sẽ khôi phục bộ lọc, vị trí cuộn và focus ở đúng thẻ. Chỉ tải danh sách và ảnh cần hiển thị khi mở Pets.
- **Edit team** mở chế độ đội hình riêng trong cùng cửa sổ. Chọn Lead hoặc một trong hai Reserve, sau đó chọn rồng thay thế. Nếu rồng đã ở đội thì thể hiện phép đổi vị trí trước khi lưu. Rồng ngoài đội vẫn có thể phát triển nếu đã có dữ liệu chiến đấu.
- Đặt Summon thành liên kết phụ của bộ sưu tập ở sảnh, nổi bật khi kho rỗng. Khi lọc ra 0 kết quả, hiện Clear filters. Khi vào từ bước chuẩn bị PvE, mở thẳng đội hình, giữ so sánh tốc độ với đối thủ và lối trở về màn đang chọn.

## 2. Hồ sơ từng rồng

| Vùng | Desktop | Điện thoại |
| --- | --- | --- |
| Điều hướng | Nút về Pets, tên rồng và trạng thái đội | Nút quay lại luôn trong tầm nhìn. Điều hướng Back lùi đúng một lớp |
| Nhận diện và cấp | Cột trái khoảng 40%, tranh idle lớn trên nền màu hệ dịu. Cấp, thanh EXP có số và nút Level Up ngay dưới tranh | Chân dung gọn cạnh tên, hệ, sao và cấp. EXP cùng Level Up ở ngay dưới |
| Sáu chỉ số | Cột phải, hai cột số liệu. HP, ATK, SPD, Crit Rate, Crit DMG, Dodge có nhãn và giá trị rõ ràng | Hai cột, chữ số căn hàng, giữ dấu %; có thể cuộn dọc |
| Ba ô trang bị | Cùng cột với chỉ số. Mỗi ô có icon, tên món, mức +n và slot. Ô trống có nút + Equip | Ba biểu tượng cùng hàng; tên dài được xuống dòng. Mở ô để đọc tên và thuộc tính đầy đủ |

Dùng nguyên tranh rồng đã duyệt. Nền giấy kem, khung gỗ mật ong, đường viền vàng mảnh, chữ nâu đậm; nút chính xanh ngọc đậm và chữ kem. Dùng Nunito sẵn có cho tên, nhãn và chữ số. Màu xanh dương, tím, vàng đi cùng số sao để người chơi nhận diện 3★, 4★, 5★. Chỉ chạy chuyển cảnh ngắn khi đổi màn; tôn trọng cài đặt Motion. Vùng chạm mục tiêu tối thiểu 44 px.

Mọi rồng đã sở hữu đều mở được hồ sơ. Game hiện có bốn loài có dữ liệu chiến đấu là Gem, Leafwing, Coralfin và Emberhorn. Với loài đang ở trạng thái Collection only, vẫn cho xem tranh, hệ, sao và cấp đã lưu. Cho biết các chức năng chiến đấu đang chờ dữ liệu loài trước khi cho tiêu vật phẩm, mặc đồ hoặc vào đội.

## 3. Level Up và mở giới hạn

1. Bấm **Level Up** để mở bảng dùng quả cho đúng rồng. Hiện cấp và EXP hiện tại, số quả đang có, số quả chọn và EXP cộng thêm. Cả ba loại dùng icon hiện có và giá trị từ catalog chung.

   | Quả | EXP mỗi quả |
   | --- | ---: |
   | Small EXP Berry | 100 |
   | Medium EXP Berry | 500 |
   | Large EXP Berry | 2.000 |

2. Tăng, giảm số lượng theo từng loại. Cho xem cấp, thanh EXP và các chỉ số thay đổi trước khi bấm **Use berries**. Ví dụ chọn một quả nhỏ và một quả vừa sẽ cộng 600 EXP; số cấp nhận được phụ thuộc bảng EXP đã duyệt. Phần EXP dư sau khi lên một cấp thường được chuyển tiếp sang cấp kế.
3. Nếu thiếu quả, hiện số đang có và nguồn nhận. Khi đã chạm trần hiện tại, thay hành động chính bằng **Ascend** nếu còn mốc kế. Bảng Ascend ghi rõ giới hạn trước/sau và số tinh thạch đang có/cần dùng. Catalog shop hiện mô tả tinh thạch I mở 30 → 40, II mở 40 → 50, III mở 50 → 60. Cần chốt mốc áp dụng theo sao và số lượng tiêu hao trước khi nối tài khoản thật.
4. Đề xuất giữ EXP dư từ quả cuối cùng đưa pet tới mốc khóa. Ví dụ còn thiếu 60 EXP tới cấp 30, dùng một quả nhỏ +100 thì đạt cấp 30 và giữ 40 EXP để cộng sau khi mở trần. Ngăn chọn thêm quả khi số đã chọn đủ để chạm trần. Cách này giúp người chơi chỉ còn quả lớn vẫn lên được mốc, nhưng cần lưu EXP chờ đột phá. Ở trần cuối, báo rõ phần dư trước khi dùng quả cuối; sau đó hiện **Max level**. Chốt quy tắc này cùng bảng EXP trước khi triển khai.
5. Khi xác nhận, server kiểm tra lại tồn kho, quyền sở hữu, trần và trạng thái hiện tại; trừ vật phẩm cùng lúc với cập nhật tiến độ. Phản hồi trả về cấp, EXP, kho còn lại và chỉ số. Nếu thao tác bị gián đoạn, thử lại cùng giao dịch sẽ chỉ tiêu vật phẩm một lần. EXP từ kết quả PvE đi qua cùng luật tăng cấp, mỗi kết quả trận chỉ được nhận một lần.

## 4. Thử, đổi và tháo trang bị

- Bấm vào **Slot 1/2/3**. Trên PC, bảng chọn nằm cạnh hồ sơ; trên điện thoại, bảng trượt từ dưới, có tên rồng và số slot trong tiêu đề. Tải kho khi mở ô đầu tiên. Tái sử dụng tìm theo tên, lọc Trong túi/Đang mặc và phân trang có sẵn.
- Chạm một món chỉ để xem thử. Hiện món hiện tại, món đang chọn và những chỉ số tổng của pet thực sự thay đổi, với giá trị trước/sau và dấu tăng/giảm. Ví dụ tháo Vital Seed có +160 HP khỏi Gem trong ảnh sẽ cho xem **HP 1.160 → 1.000**. Giữ nút xác nhận sát vùng so sánh.
- Bấm **Equip**, **Swap** hoặc **Unequip** để thực hiện. Nếu món thuộc pet khác, ghi rõ hai tên, hai vị trí và đích đến của món đang mặc. Logic hiện tại cho phép đổi chỗ hai món; bản xem trước phải khớp với kết quả lưu. Khi túi đầy, vẫn cho đổi nếu số ô túi sử dụng không tăng. Lỗi lưu giữ nguyên lựa chọn để thử lại.
- Mở Forge từ thông tin món nếu cần cường hóa, rồi quay lại đúng pet và slot. Trong Pets, chỉ cần cho người chơi xem mức +n và tổng chỉ số sau cường hóa.

**Quyết định triển khai.** Đã chọn A. Chỉ demo cho phép dùng quả EXP và tinh thạch trong đợt này. Tài khoản thật lưu từng thay đổi trang bị ngay khi xác nhận.

## 5. Chọn cách lưu

| Phương án | Lợi ích | Đánh đổi |
| --- | --- | --- |
| **A · Xác nhận ngay tại thao tác** | Use berries xác nhận tiêu vật phẩm; Equip xác nhận món vừa thử; Save team chỉ xuất hiện khi sửa đội. Quay về danh sách không cần nhớ bấm Save lần nữa | Muốn thử cả bộ ba món phải xác nhận từng lần |
| **B · Lưu bản phối trang bị** | Có thể thử nhiều ô hoặc nhiều rồng, xem kết quả rồi lưu một lần như luồng hiện có | Phải giữ bản nháp khi chuyển hồ sơ và hỏi khi rời màn. Tiêu quả vẫn cần xác nhận riêng |

Đề xuất **A** vì luồng chính là chọn một con rồng, chăm nó rồi quay lại danh sách. Với cả hai phương án, chỉ đội hình mới cần tối thiểu một pet ra trận. Thao tác xem hồ sơ không phụ thuộc vào việc pet có trong đội.

## 6. Thứ tự triển khai

| Đợt | Công việc | Điều kiện hoàn tất |
| --- | --- | --- |
| 1 · Bộ sưu tập và hồ sơ | Tách điều hướng khỏi `showTeam` trong `apps/game-client/src/team/`; dùng roster và ảnh hiện có. Tách hành động mở hồ sơ khỏi hành động chọn thành viên. Giữ điểm vào từ sảnh, Shrine và trước trận | Mở Pets thấy danh sách; một lần bấm vào rồng mở đúng hồ sơ; Back giữ vị trí trước đó; rồng sưu tập mở được |
| 2 · Đội hình và trang bị | Dùng lại bộ so sánh trong `pet-equipment.ts`, bộ chọn kho và giao dịch lưu đội/trang bị hiện có. Giữ nguyên trang bị các pet ngoài đội và đội hình khi cập nhật một món. Tránh ghi đè bằng bản đội hình đã cũ | Số liệu xem thử khớp sau khi lưu và tải lại; xử lý được ô trống, chuyển giữa hai pet, túi đầy; quay lại PvE đúng encounter |
| 3 · Tiến độ thật | `OwnedPet` hiện lưu level và slot. Thêm EXP và mốc giới hạn đã mở, xác định mặc định cho dữ liệu cũ. Dùng chung bảng tăng trưởng trong `packages/game-core/src/pets/` cho hồ sơ, EXP từ quả/PvE và chỉ số vào trận. Đặt phần ghi dữ liệu ở `apps/game-server/src/players/` | Không mất cấp của tài khoản cũ. Có thể tăng nhiều cấp, chạm mốc, đột phá và tải lại. Preview, tài khoản thật và trận PvE dùng cùng phép tính |
| 4 · Kiểm thử thực tế | Desktop, điện thoại 360–390 px, bàn phím, Motion tắt. Thử 2 pet như ảnh, toàn bộ roster, kho đầy, mạng lỗi, bấm xác nhận hai lần và quay lại từ PvE | Không tràn ngang, không mất ngữ cảnh và không tiêu hai lần. HP/ATK/SPD ghi trong hồ sơ trùng với chỉ số khởi đầu trận với cùng đội hình |

Trước đợt 3 cần duyệt bảng EXP theo cấp, tăng chỉ số nào, giới hạn theo sao, cách chia EXP cho đội sau PvE và chính sách khi vượt trần. Những quyết định cân bằng này có thể làm song song với việc duyệt hai màn hình đầu tiên.

**Tiến độ triển khai.** Sảnh mở bộ sưu tập, còn điểm vào từ PvE mở đội hình và giữ màn đang chọn. Trang bị lưu theo từng ô khi xác nhận. Từ bảng chọn trang bị, **Open Forge** mở đúng món ở chế độ Enhance. **Back to equipment** cập nhật chỉ số xem trước và giữ đúng pet, slot đang chọn. Level Up và Ascend chạy trong demo bằng kho vật phẩm của phiên hiện tại. Đợt 3 chờ duyệt các quy tắc trên.

**Phạm vi bản mẫu.** Bản HTML minh họa bộ sưu tập, hồ sơ và hai thao tác trong hồ sơ bằng dữ liệu tạm. Số lượng sở hữu, trần và đường tăng trưởng trong bản mẫu chỉ dùng để đánh giá tương tác. Tải lại trang sẽ đặt lại dữ liệu mẫu.
