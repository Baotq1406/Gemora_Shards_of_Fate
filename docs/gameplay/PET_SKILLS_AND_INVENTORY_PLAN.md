# Gemora · Kỹ năng 11 pet, gacha và kho đồ

**Bản đề xuất ngày 04/12/2026.** Phạm vi gồm Gem khởi đầu và 10 loài trong Prism Shrine. Hệ số của bảy pet mới dùng để chơi thử. Các thay đổi schema ở mục 4 chờ duyệt.

## 1. Từ kết quả quay tới trận đấu

| Bước của người chơi | Hiện trạng đã đối chiếu | Việc cần làm |
| --- | --- | --- |
| Quay x1 hoặc x10 ở sảnh | Prism Shrine trên client tự quay bằng RNG và giữ lịch sử preview trong bộ nhớ. Server đã có API quay, lưu kết quả và lịch sử riêng. | Tài khoản thật gửi yêu cầu lên server. Hiệu ứng mở thưởng đọc đúng thứ tự, sao, cờ trùng và số mảnh trong biên nhận. Giữ quay thử tại demo. |
| Nhận pet và xếp đội | DB lưu được cả 11 loài. Chỉ Gem, Emberhorn, Coralfin và Leafwing có chỉ số và bộ skill chiến đấu. Team Builder vô hiệu hóa bảy loài còn lại, server cũng kiểm tra điều kiện này. | Mở từng loài khi chỉ số, cả hai skill, HUD và replay đã chạy được. Pet đã sở hữu tự dùng được qua cùng mã loài. |
| Mở Bag | Bag của tài khoản thật hiện vàng, trứng và các vật phẩm cộng dồn. Màn Pets có luồng đọc và đeo trang bị. | Thêm tab trang bị vào Bag, chỉ rõ từng bản đang rảnh hoặc đang đeo bởi pet nào. Mở chi tiết pet qua màn Pets hiện có. |
| Mặc đủ bộ | DB có 5 mẫu trang bị. Thư mục art đã có 13 bộ đủ ba hình crest, collar, bracer. Ba ô đeo hiện là ô tự do, server mới cộng chỉ số từng món. | Đăng ký mã món trước khi phát thưởng, thêm thông tin bộ và tính hiệu ứng theo ba món khác nhau trên cùng một pet. |

## 2. Bộ skill theo từng loài

Giữ cách chơi đang có trên HUD. Chỉ pet đang hoạt động dùng skill. Chiêu thường tiêu 40 Mana cá nhân, tối đa một lần mỗi pet mỗi lượt. Ultimate tiêu 100 Rage chung của đội. Người chơi vẫn thực hiện nước ghép sau khi tung chiêu. Đợt đầu có hai chiêu chủ động mỗi loài. Ý tưởng nội tại trong bản roster cũ có thể thử sau khi cân bằng cùng hiệu ứng bộ trang bị.

| Pet | Hệ, vai trò | Chiêu thường | Ultimate |
| --- | --- | --- | --- |
| Gem · khởi đầu | Thường · phòng thủ rồi đánh kiếm | **Crystal Guard** đặt lại khiên bền ở 50 và tăng 35% đòn kiếm kế tiếp của Gem. Giữ qua đổi pet. | **Crystal Rush** gây 320% ATK lên mục tiêu. |
| Emberhorn · 3★ | Hỏa · sát thương trực tiếp | **Fire Breath** gây 180% ATK lên mục tiêu. | **Inferno Roar** gây 360% ATK lên mục tiêu. |
| Coralfin · 3★ | Thủy · hồi cả đội | **Healing Wave** hồi 12% HP tối đa cho từng đồng minh còn sống. | **Tidal Renewal** hồi 24% cho từng đồng minh còn sống. |
| Leafwing · 3★ | Mộc · bảo vệ cả đội | **Leaf Ward** tạo khiên bằng 12% HP tối đa cho từng đồng minh còn sống. | **Verdant Aegis** tạo khiên 24% cho từng đồng minh còn sống. |
| Glimwing · 3★ | Quang · chuẩn bị đổi pet | **Spark Relay** nạp 12 Mana cho mỗi đồng đội còn sống ngoài Glimwing. | **Guiding Aurora** nạp 24 Mana cho mỗi đồng đội còn sống ngoài Glimwing và hồi 8% HP tối đa cho cả đội còn sống. |
| Ashclaw · 4★ | Hỏa · tích Rage khi tấn công | **Cinder Roar** gây 135% ATK lên mục tiêu và nạp 10 Rage cho đội. | **Caldera Break** gây 290% ATK lên mục tiêu và 80% ATK lên từng địch còn sống khác. |
| Frostshell · 4★ | Thủy · đỡ đòn | **Ice Carapace** tạo khiên tạm bằng 20% HP tối đa của bản thân. | **Glacier Bastion** tạo khiên tạm 30% cho bản thân và 15% cho từng đồng đội còn sống khác. |
| Thornpaw · 4★ | Mộc · chuẩn bị đòn kiếm | **Briar Mark** gây 120% ATK và đánh dấu mục tiêu. Đòn kiếm kế tiếp của đội vào đúng địch đó tăng 25%. | **Wild Hunt** gây 230% ATK và đặt dấu tăng 45% cho đòn kiếm kế tiếp. |
| Duskfox · 4★ | Ám · kết liễu | **Dusk Fang** gây 145% ATK, tăng thành 210% nếu mục tiêu dưới 40% HP trước đòn. | **Nightfall** gây 290% ATK, tăng thành 395% dưới cùng ngưỡng. |
| Auralis · 5★ | Quang · cứu đồng đội nguy cấp | **Dawnveil** hồi 14% HP tối đa và tạo khiên 10% cho đồng minh còn sống có tỉ lệ HP thấp nhất. | **Aurora Sanctuary** hồi 16% HP tối đa và tạo khiên 12% cho mỗi đồng minh còn sống. |
| Noctyra · 5★ | Ám · chuẩn bị nước ghép | **Lunar Imprint** chọn một ô kiếm thường và biến thành kiếm ×2. Khi thu, ô đó tính như hai kiếm. | **Eclipse Weave** gây 220% ATK lên mục tiêu và biến một ô kiếm thường do người chơi chọn thành Charge ngang. |

Bốn hàng đầu giữ hành vi đang chạy. Bảy hàng sau là đề xuất. Hệ số sát thương tính trên ATK của pet ra chiêu. Hồi và khiên tính trên HP tối đa của người nhận. Mục tiêu là để Emberhorn vẫn mạnh khi đánh một boss, Coralfin vẫn hồi đội tốt nhất mỗi lần dùng, còn pet hiếm mở cách chuẩn bị hoặc phối hợp nước ghép.

**Quy tắc cần chốt trong bộ xử lý trận**

- Mana và Rage có trần 100. Nếu cả đội hình chỉ còn Glimwing, hoặc mọi mục tiêu của Spark Relay đã đầy Mana, khóa chiêu thường và giải thích ngay tại nút. Ultimate vẫn dùng được nếu ít nhất một đồng minh có thể nhận hồi máu hoặc Mana.
- Khiên tạm chịu trần 30% HP tối đa và hết sau pha địch. Với khiên của Gem, giữ đúng cách làm mới lớp khiên bền, thứ tự hấp thụ và thời điểm tiêu buff kiếm như hiện tại. Khi Auralis gặp nhiều pet bằng tỉ lệ HP, chọn slot đội nhỏ nhất.
- Dấu Thornpaw dùng được sau khi đổi pet, trên đúng địch đã đánh dấu. Chỉ một dấu trên mỗi địch, dùng lại giữ mức cao hơn và làm mới thời hạn. Tiêu khi giải quyết sát thương kiếm của nước ghép, kể cả khi bị khiên chặn. Nếu chưa tiêu thì hết sau pha địch kế tiếp. Skill gây sát thương không tiêu dấu. Kiểm tra riêng phép nhân với buff kiếm của Gem.
- Đòn phụ của Ashclaw chỉ xét những địch sống khác tại lúc tung. PvE mở đầu hiện có một địch mỗi trận, vì vậy cần kiểm tra cả hiệu quả đánh boss và tình huống nhiều địch trong Practice/fixture.
- Noctyra chọn ô trước khi trả tài nguyên. Ô hợp lệ phải là kiếm thường, giữ nguyên ID và loại kiếm. Hủy, chọn sai, hoặc không còn ô hợp lệ thì giữ nguyên tài nguyên và bàn. Ô mới chờ nước ghép kích hoạt theo luật có sẵn. Server kiểm tra chỉ số ô trong nhật ký trận. Việc chọn ô cho phép dự tính nước ghép, đổi lại cần thêm thao tác trên mobile. Phương án ít thao tác hơn là core tự chọn theo thứ tự cố định và hiển thị ô trước khi xác nhận.

## 3. Kiểm tra PostgreSQL và các đường cấp thưởng

Kiểm tra DB theo cấu hình game-server trong giao dịch chỉ đọc ngày 04/12/2026. Cả 10 migration trong repo đều đã áp dụng, checksum khớp. DB có 7 mã item gồm 2 vật phẩm cộng dồn và 5 mẫu trang bị. Truy vấn kiểm tra không thấy dòng stack có số lượng dương mang mã trang bị. Đây là kết quả trên DB đang kết nối ở môi trường dự án.

| Dữ liệu | Đang lưu ở đâu | Đánh giá |
| --- | --- | --- |
| Quyền sở hữu pet | `OwnedPet(profileId, species)`, level, slot | Khóa chính phù hợp luật một loài mỗi người. Slot trong 1–3 và duy nhất trong đội. Chiêu dùng chung theo loài đặt ở game-core. Khi triển khai tiến cấp cá nhân mới cần xem lại dữ liệu tiến trình. Level đã lưu, hiện hàm dựng chỉ số nhận species và gear. |
| Vàng, trứng, mảnh | `PlayerWallet`, `InventoryStack(profileId, itemCode)`, `ItemDefinition` | Vàng nằm trong ví. Trứng và Memory Shard cộng dồn. Có ràng buộc số dư/số lượng không âm. Đọc được cho Bag hiện tại. |
| Trang bị | `EquipmentDefinition` và `OwnedEquipment` | Mỗi bản có ID riêng, hai món cùng mã có thể thuộc hai pet. FK gắn món vào đúng pet của cùng hồ sơ. Mỗi pet có tối đa ba ô. Đủ cho mặc/tháo và nhiều bản trùng. |
| Biên nhận quay | `EconomyTransaction`, `EconomyEntry`, `SummonPull` | Server trừ 10 trứng/lượt, cấp thưởng, ghi thứ tự 1–10, loại thưởng, sao, phiên bản banner, cờ trùng và số mảnh trong một transaction. Khóa hồ sơ và khóa yêu cầu chống cấp lại khi gửi lại cùng thao tác. |
| Bảo hiểm | `PlayerBannerState(profileId, bannerPool)` | Mốc 10 đảm bảo thưởng 4★ trở lên. Mốc 80 đảm bảo **rồng** 5★. Trang bị 5★ vẫn tăng bộ đếm rồng. Tôn trọng chu kỳ 50 cũ của hồ sơ có cờ chuyển tiếp. |

Pet mới tạo một dòng sở hữu. Pet quay trùng 3★/4★/5★ lần lượt cho 5/15/50 Memory Shard. Trang bị quay trùng tạo thêm bản có ID riêng. Các biên nhận cũ giữ kết quả và phiên bản gốc khi đổi pool.

**Lỗi có thể phát sinh khi mở rộng phần thưởng.** Gacha cấp trang bị vào `OwnedEquipment`. Đường nhận thư hiện đưa mọi `itemCode` vào `InventoryStack`. Nếu sau này gửi trang bị qua thư, người chơi có thể thấy số lượng trong túi mà không có bản để đeo. Dùng chung một hàm cấp vật phẩm: nhận diện mã có `EquipmentDefinition`, tạo đúng số bản, ghi sổ một lần trong cùng transaction; các mã cộng dồn đi vào stack. Áp dụng trước khi phát trang bị từ thư hoặc sự kiện. Giữ nguyên chính sách thưởng pet trùng theo nguồn.

## 4. Phương án database để duyệt

| Phương án | Thay đổi | Lợi ích | Chi phí và thời điểm |
| --- | --- | --- | --- |
| **A · Kho và gacha hiện tại** | Giữ schema. Bag dùng snapshot từ `GET /players/me/home` và bản trang bị từ `GET /players/me/equipment`. Pet dùng catalog trong core. | Có thể giao sớm luồng quay → nhận → xem → đeo. | Sao, hình và luật bộ muốn thử trước phải tra theo mã trong catalog phiên bản game. Phù hợp cho kho MVP. |
| **B · Catalog trang bị theo bộ** | Migration bổ sung metadata item và bộ như bên dưới, giữ các bảng sở hữu và lịch sử. | Kho lọc được hạng/loại, hiển thị đúng 1/3–3/3 và tra bộ theo mã. Server dùng cùng bộ với client khi chốt chỉ số. | Cần ánh xạ mã, backfill, kiểm tra đồ cũ và cập nhật DTO. **Khuyến nghị khi đưa các bộ vào pool thật.** |

**Phạm vi B đề xuất**

1. `ItemDefinition.kind` phân biệt vật phẩm cộng dồn và trang bị; `rarity` cho phép bỏ trống đối với tài nguyên không xếp sao. Có thể suy ra icon từ mã qua catalog client. Chỉ thêm `iconKey` khi tên asset khác quy ước.
2. Thêm `EquipmentSet(code, name, rarity, effectKey)`. `EquipmentDefinition` thêm `setCode?` và `pieceType?` cho crest/collar/bracer. FK tới bộ; mỗi cặp bộ và loại mảnh có tối đa một mã món. Bảo đảm khi seed rằng sao của ba món khớp sao của bộ. Năm mẫu cũ giữ bonus và cách đeo, không tự gán vào bộ mới.
3. Giữ ba ô tự do để tương thích đồ đang mặc. Bonus chỉ kích hoạt khi **cùng một pet** đeo đủ ba loại mảnh khác nhau cùng bộ 4★ hoặc 5★. Ba món cùng mã không kích hoạt. Đồ 3★ chỉ cộng chỉ số. Dùng danh mục hiệu ứng cho phép trong game-core và kiểm tra `effectKey` khi nạp catalog. Tính lại khi đổi đồ và chốt vào dữ liệu trận lúc bắt đầu.
4. Thêm cột nullable → backfill 7 mã đã biết theo định nghĩa → kiểm tra mã ngoài danh mục, stack trang bị, cặp bộ/mảnh thiếu và ràng buộc → thêm ràng buộc cuối. Nếu gặp dữ liệu lệch, lập danh sách để duyệt trước khi chuyển quyền sở hữu. Khi phát hành, so sánh số bản từng người trước/sau và mở pool bằng phiên bản banner mới sau khi client đọc được mã mới.

**Quyết định đề xuất:** Duyệt A để làm kho và nối Shrine thật. Duyệt riêng B khi chốt danh sách bộ và hiệu ứng. Có thể đóng gói cùng đợt phát hành nếu mục tiêu là kho có set bonus ngay ngày đầu. Chưa có nhu cầu tạo bảng skill riêng cho mỗi người, bảng kho tổng hay một bản sao pet cho mỗi lần quay.

## 5. Thứ tự triển khai và tiêu chí nghiệm thu

| Bước | Phạm vi | Chạy thử để nghiệm thu |
| --- | --- | --- |
| 1 · Danh mục và luật skill | Thống nhất mã loài, sao, vai trò, chỉ số cơ bản và hai skill trong game-core. Thay nhánh hiệu ứng theo loài bằng từng hiệu ứng có mục tiêu rõ ràng. HUD đọc chi phí/mô tả cùng nguồn. | Bốn pet cũ giữ kết quả ở cùng seed; Gem qua đổi pet, heal giới hạn HP, khiên hết hạn đúng pha. |
| 2 · Mở bảy pet | Trước tiên Glimwing, Ashclaw, Frostshell, Duskfox; sau đó Thornpaw, Auralis và cuối cùng Noctyra. Hoàn thiện Team Builder, kiểm tra API đội/trang bị, portrait, tooltip và animation fallback cho từng loài. | Rút được pet → thêm vào đội → mang đồ → dùng đủ hai chiêu trong Practice và PvE. Test HP đúng 40%, địch chết giữa hiệu ứng, cạn mục tiêu và đội hình một pet. |
| 3 · Replay và cân bằng | Phiên bản hóa luật khi đổi hành vi. Với Noctyra, mở rộng lệnh skill/ultimate có tọa độ, kiểm tra ở server; ticket cũ đi theo luật cũ. Giữ seed và dữ liệu chỉ số/bộ trang bị tại lúc bắt đầu. | Cùng seed, đội và log cho cùng bàn, HP và kết quả trên client/server, kể cả khi đổi đồ ngoài trận. So sát thương, hồi máu hữu ích, khiên thực sự hấp thụ và số lượt thắng ở cùng màn/seed; xem riêng quang–ám. |
| 4 · Shrine thật và Bag | Ưu tiên bước này trước bước 2 nếu cần kho sớm. Mỗi lần bấm quay sinh một request key, retry giữ key tới khi biết kết quả. Dùng biên nhận phát animation; tải lại home và equipment sau giao dịch. Tab Materials/Equipment, lọc đang đeo/còn rảnh; chi tiết món, chỉ số, pet đang đeo và thao tác mặc/tháo dùng API hiện có. | Kiểm tra x1/x10, thiếu trứng, mất mạng sau commit, lặp request, quay trùng trong cùng lượt x10, mở lại app. Số trứng, mảnh, gear và lịch sử phải khớp sau khi tải lại. Hai tab trình duyệt đổi đồ cùng lúc phải tải lại đúng trạng thái khi xung đột. |
| 5 · Bộ ba sau duyệt B | Đăng ký từng bộ mới, giữ 3 bộ 5★ theo định hướng art. Preview và tính hiệu ứng thật dùng cùng luật trong core. | 2/3, 3/3, đeo trùng loại, trộn hai bộ, tháo/chuyển giữa hai pet, bộ 3★ đủ ba món và bộ 4★/5★ đủ ba món. Thư tặng hai bản cho hai ID khác nhau. |

**Nguồn trong repo**

- Roster và luật chiến đấu nằm tại [catalog](../../packages/game-core/src/pets/catalog.ts), [stats](../../packages/game-core/src/pets/stats.ts), [skills](../../packages/game-core/src/pets/skills.ts) và [battle](../../packages/game-core/src/battle/battle.ts). Ý tưởng vai trò trước đây nằm ở [kế hoạch roster](MONSTER_ROSTER_GACHA_PLAN.md).
- Pool, tỉ lệ và bộ đếm dùng [economy của core](../../packages/game-core/src/economy.ts). Việc cấp tài sản dùng [economy của server](../../apps/game-server/src/players/economy.ts), [equipment](../../apps/game-server/src/players/equipment.ts) và [schema Prisma](../../apps/game-server/prisma/schema.prisma).
- Điểm nối client nằm ở [sảnh và Bag](../../apps/game-client/src/app/player-screen.ts), [Prism Shrine](../../apps/game-client/src/home/prism-shrine.ts) và [Team Builder](../../apps/game-client/src/team/home-team.ts).
