# Gemora · Kế hoạch kỹ năng, chỉ số pet và dữ liệu chiến đấu

Ngày 05/12/2026 · Phạm vi gồm Gem khởi đầu và 10 loài của Prism Shrine. Đặc tả kỹ năng dùng [Pet Skill Design V2.1](Gemora_Pet_Skill_Design_V2.1_Detailed.docx). Phần chỉ số ghi lại các hệ số đã áp dụng. Những cơ chế V2.1 còn để mở được ghi rõ ở mục 5.

## 1. Quyết định thiết kế

Hai kỹ năng đi cùng loài ngay khi pet được phép vào trận. Lưu tiến độ cá nhân ở PostgreSQL, định nghĩa chỉ số và hành vi kỹ năng trong game-core, lưu bộ chỉ số thực chiến và phiên bản luật khi server cấp vé PvE. Với thiết kế này, **có thể triển khai 11 pet mà không cần migration**. Phần lớn công việc nằm ở bộ xử lý kỹ năng, các giới hạn bốn loài và việc xác thực lại trận cũ.

Dùng Gem, Emberhorn và Leafwing làm mốc cho chỉ số khởi đầu. Điều chỉnh Coralfin vì V2.1 định hướng healer nhiều HP trong khi chỉ số hiện hành là 800 HP và 100 ATK. So với bảng đề xuất đầu tiên, tăng khoảng 3–5% HP và ATK gốc cho từng pet 4★ và khoảng 7–8% cho từng pet 5★. Hai pet 5★ thêm 1 SPD. Các mức tăng đã nằm trong bảng cấp 1. Từ cấp 2 đến cấp 60, cả sáu chỉ số tăng như mục 2. Hệ số kỹ năng lấy theo V2.1. Emberhorn vẫn là lựa chọn mạnh khi cần đánh một boss bằng sát thương trực tiếp. Không thêm cấp kỹ năng, chỉ số DEF riêng cho pet hay nội tại thứ ba vào phạm vi này.

## 2. Chỉ số cho 11 pet

Cột HP, ATK, SPD, chí mạng và sát thương chí mạng là chỉ số cấp 1 khi chưa mặc đồ. Sát thương chí mạng 150% nghĩa là đòn crit gây 1,5 lần sát thương. Né cơ bản bằng **0% cho cả 11 loài**. Pet nhận thêm Né theo cấp và trang bị. Trong core, 1% tương ứng 100 điểm cơ bản.

| Pet | Bậc và hệ | Vai trò | HP | ATK | SPD | Chí mạng | Sát thương chí mạng |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Gem | Khởi đầu · Thường | Phòng thủ, phản công bằng Kiếm | 1.000 | 115 | 100 | 5% | 150% |
| Emberhorn | 3★ · Hỏa | Sát thương đơn mục tiêu | 1.000 | 130 | 104 | 5% | 150% |
| Coralfin | 3★ · Thủy | Hồi máu cả đội | 1.060 | 96 | 97 | 5% | 150% |
| Leafwing | 3★ · Mộc | Che chắn cả đội | 1.200 | 95 | 90 | 5% | 150% |
| Glimwing | 3★ · Quang | Mở trận, nạp Mana dự bị | 1.000 | 88 | 112 | 5% | 150% |
| Ashclaw | 4★ · Hỏa | Chịu đòn, phản sát thương | 1.300 | 102 | 88 | 5% | 150% |
| Frostshell | 4★ · Thủy | Khiên cá nhân, khống chế Mana | 1.320 | 96 | 86 | 5% | 150% |
| Thornpaw | 4★ · Mộc | Đánh dấu, tự hồi máu | 1.120 | 115 | 98 | 6% | 150% |
| Duskfox | 4★ · Ám | Dồn sát thương khi địch yếu | 940 | 134 | 110 | 8% | 150% |
| Auralis | 5★ · Quang | Cứu nguy, bảo hộ, tạo trường | 1.220 | 98 | 100 | 5% | 150% |
| Noctyra | 5★ · Ám | Ám sát sau khi chuẩn bị dấu ấn | 920 | 136 | 115 | 12% | 155% |

### Tăng chỉ số theo loài từ cấp 1 đến trần 60

Game áp dụng sáu hệ số riêng cho từng loài trong cả 59 lần lên cấp. Mức +2% HP gốc và +2,5% ATK gốc là mốc cân bằng. Phiên bản trước dùng chung +2% HP, +2,5% ATK, +0,1 SPD, +0,10 điểm phần trăm chí mạng, +0,25 sát thương chí mạng và +0,06 Né để đối chứng.

#### Mức tăng mỗi cấp

HP và ATK tính theo % chỉ số cấp 1 trước trang bị. SPD tính bằng điểm tốc độ. Ba cột cuối là điểm phần trăm cộng thẳng, ví dụ 5% chí mạng cộng 0,10 điểm thành 5,10%.

| Pet | Vai trò theo bộ kỹ năng | HP | ATK | SPD | Chí mạng | ST chí mạng | Né |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gem | Công thủ cân bằng, đánh Kiếm sau Crystal Guard | 2,05% | 2,50% | 0,1 | 0,10 | 0,25 | 0,05 |
| Emberhorn | Dồn sát thương Hỏa trực tiếp | 1,85% | 2,65% | 0,1 | 0,12 | 0,32 | 0,04 |
| Coralfin | Hồi cả đội, trụ sân chờ đủ Mana | 2,20% | 2,20% | 0,1 | 0,06 | 0,16 | 0,07 |
| Leafwing | Đỡ đòn và phủ khiên cả đội | 2,30% | 2,10% | 0,1 | 0,05 | 0,15 | 0,04 |
| Glimwing | Giành lượt đầu, nạp Mana dự bị | 1,95% | 2,15% | 0,3 | 0,06 | 0,16 | 0,10 |
| Ashclaw | Nhận đòn để phản sát thương | 2,25% | 2,35% | 0,1 | 0,07 | 0,20 | 0,02 |
| Frostshell | Dựng khiên cá nhân theo HP, gây Chill khi trúng đòn | 2,30% | 2,20% | 0,1 | 0,06 | 0,18 | 0,02 |
| Thornpaw | Đánh dấu bằng ATK và tự hồi từ đòn đánh | 2,05% | 2,55% | 0,1 | 0,11 | 0,26 | 0,06 |
| Duskfox | Dồn sát thương khi địch yếu, rút lui nhờ Né | 1,75% | 2,55% | 0,2 | 0,14 | 0,34 | 0,09 |
| Auralis | Cứu đồng đội nguy cấp và tạo trường | 2,20% | 2,20% | 0,2 | 0,06 | 0,18 | 0,06 |
| Noctyra | Đặt Lunar Mark rồi dồn sát thương | 1,70% | 2,55% | 0,2 | 0,13 | 0,32 | 0,08 |

#### Mốc cấp 60 trước trang bị

Với HP hoặc ATK, lấy chỉ số cấp 1 cộng phần nguyên của `chỉ số cấp 1 × hệ số mỗi cấp × (cấp − 1)`. Bốn chỉ số còn lại cộng tuyến tính. Ví dụ Emberhorn có 130 ATK ở cấp 1, 229 ở cấp 30 và 333 ở cấp 60.

| Pet | HP | ATK | SPD | Chí mạng | ST chí mạng | Né |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gem | 2.209 | 284 | 105,9 | 10,90% | 164,75% | 2,95% |
| Emberhorn | 2.091 | 333 | 109,9 | 12,08% | 168,88% | 2,36% |
| Coralfin | 2.435 | 220 | 102,9 | 8,54% | 159,44% | 4,13% |
| Leafwing | 2.828 | 212 | 95,9 | 7,95% | 158,85% | 2,36% |
| Glimwing | 2.150 | 199 | 129,7 | 8,54% | 159,44% | 5,90% |
| Ashclaw | 3.025 | 243 | 93,9 | 9,13% | 161,80% | 1,18% |
| Frostshell | 3.111 | 220 | 91,9 | 8,54% | 160,62% | 1,18% |
| Thornpaw | 2.474 | 288 | 103,9 | 12,49% | 165,34% | 3,54% |
| Duskfox | 1.910 | 335 | 121,8 | 16,26% | 170,06% | 5,31% |
| Auralis | 2.803 | 225 | 111,8 | 8,54% | 160,62% | 3,54% |
| Noctyra | 1.842 | 340 | 126,8 | 19,67% | 173,88% | 4,72% |

#### Các điểm cần nhìn thấy trong trận

- **Emberhorn, Duskfox và Noctyra.** Ở cấp 60 trên mục tiêu trung tính DEF 0, không đồ và chưa có buff, một lần ghép 3 Kiếm tính cả xác suất crit cho khoảng 361, 373 và 389 sát thương kỳ vọng. Duskfox hơn Emberhorn khoảng 3,4%, Noctyra hơn khoảng 8%. Với Ultimate trực tiếp theo V2.1, Emberhorn có thể gây 1.198 sát thương trước crit. Ưu thế riêng của hai sát thủ đến từ ngưỡng HP, khiên và dấu ấn. Tách riêng các tình huống này khi đo.
- **Glimwing và Noctyra.** Glimwing bắt kịp Noctyra cùng cấp ở cấp 31 (121 SPD) và vượt từ cấp 32. Đặt Glimwing đứng đầu mới tận dụng được SPD trong PvE. Đo lượt mở màn và số lượt đến khi dự bị đủ 40 Mana.
- **Leafwing, Coralfin và Auralis.** Hồi và khiên đội tính theo HP của từng người nhận. Trên đồng đội có 2.000 HP, Ultimate của Coralfin hồi tới 480 HP, Leafwing cấp tới 480 khiên, Auralis hồi tới 320 và cấp tới 240 khiên theo V2.1. HP riêng giúp các pet sống tới lượt cứu đội. Đo HP hồi hữu ích và lượng khiên thực sự hấp thụ.
- **Ashclaw, Frostshell và Thornpaw.** Giữ Né thấp cho hai pet cần trúng đòn để phản hoặc gây Chill. Với 3.111 HP, Frostshell tự tạo 622 khiên trước trang bị theo hệ số 20%. Với Thornpaw, theo dõi riêng sát thương Seed thực sự kích nổ và HP thực hồi từ Wild Hunt. Gem dùng làm đối chứng công thủ, kiểm giá trị của khiên cố định 50 và đòn Kiếm sau buff ở các cấp cao.

**EXP và đột phá.** Giữ giá hiện tại là `100 × L` EXP cho bước từ cấp L lên L+1. Cấp 59 → 60 cần **5.900 EXP**. Tinh thể mở thêm giới hạn cấp. Chỉ số tăng khi pet thực sự lên cấp. EXP dư ở mốc 30/40/50 được bảo lưu và dùng ngay sau khi mở trần.

| Chặng | EXP của chặng | EXP tích lũy từ cấp 1 | Khi đến cuối chặng |
| --- | ---: | ---: | --- |
| 1 → 30 | 43.500 | 43.500 | Dùng 1 Ascension Crystal I để mở đến cấp 40. |
| 30 → 40 | 34.500 | 78.000 | Dùng 1 Ascension Crystal II để mở đến cấp 50. |
| 40 → 50 | 44.500 | 122.500 | Dùng 1 Ascension Crystal III để mở đến cấp 60. |
| 50 → 60 | 54.500 | **177.000** | Hiển thị **Lv. 60 · MAX** và khóa cả cho ăn lẫn đột phá. |

Ví dụ Frostshell ở cấp 30 có 2.200 HP và 157 ATK. Nếu pet đang giữ 3.000 EXP dư, dùng tinh thể I sẽ mở cấp 40 và vừa đủ lên cấp 31 với 2.230 HP, 159 ATK. Nếu EXP dư bằng 0, pet vẫn ở cấp 30 sau đột phá. Ở bước cuối, màn xem trước hiển thị phần EXP dư của lượng thức ăn đã chọn. Khi lên cấp 60, EXP hiện tại về 0, yêu cầu cho ăn tiếp không tiêu vật phẩm. [EXP và giới hạn cấp](../../packages/game-core/src/pets/growth.ts) · [Danh mục tinh thể](../../packages/game-core/src/shop.ts)

**Đã áp dụng công thức tăng cấp.** Game tính cả sáu chỉ số theo cấp, sau đó cộng bonus từng món đã cường hóa. Màn Pets, xem trước tăng cấp và build server lúc mở PvE cùng dùng `combatStats`. Game tính lại chỉ số từ cấp đã lưu đối với pet cũ. Vé PvE đã cấp đọc build chốt lúc tạo. Ví dụ Noctyra cấp 60 có 340 ATK. Bộ Eclipse Regent +9 cộng 66 ATK theo công thức, cho tổng 406 ATK khi loài đủ điều kiện mặc đồ. Hiện cả 11 loài có thể xem chỉ số và tăng cấp. Điều kiện dùng trang bị và vào trận vẫn dựa trên mức hoàn thiện kỹ năng của loài. [Chỉ số gốc và cường hóa](../../packages/game-core/src/pets/stats.ts) · [Chốt đội hình](../../apps/game-server/src/players/equipment.ts) · [Hồ sơ pet](../../apps/game-client/src/team/pet-profile.ts)

### Đối chiếu sức mạnh theo cấp

**Sát thương của một lần ghép 3 Kiếm.** Bảng dưới tính trung bình đòn thường và đòn chí mạng trên mục tiêu trung tính, DEF 0, chưa mặc đồ và chưa dùng kỹ năng. Ở cấp 1, Duskfox đánh mạnh hơn Emberhorn khoảng 4,6%, Noctyra khoảng 8,7%. Duskfox có 940 HP và Noctyra có 920 HP, nên cả hai cần cân nhắc thời điểm vào sân.

| Pet gây sát thương | Cấp 1 | Cấp 30 | Cấp 60 |
| --- | ---: | ---: | ---: |
| Emberhorn · 3★ | 133,25 | 240,45 | 360,66 |
| Duskfox · 4★ | 139,36 | 249,76 | 373,05 |
| Noctyra · 5★ | 144,88 | 259,81 | 389,37 |

**Khả năng chịu đòn và đi trước.** Frostshell có 1.320 HP, cao hơn Leafwing 10%, với SPD 86. Auralis có 1.220 HP và nhỉnh hơn Coralfin 3 SPD. SPD của pet dẫn đầu chỉ quyết định lượt mở màn trong PvE. Auralis cấp 1 có 100 SPD, hòa tốc độ với địch màn 4. Không có trang bị, Noctyra cấp 16 có 118 SPD và hòa Elderbloom màn 10. Từ cấp 17, Noctyra có 118,2 SPD và đi trước nếu đứng ở vị trí dẫn đầu. Khi hòa tốc độ, mỗi bên có 50% cơ hội mở màn. [Luật vào trận](../../packages/game-core/src/campaign/opening.ts) · [Luật lượt và sát thương](../../packages/game-core/src/battle/battle.ts)

## 3. Hai kỹ năng của từng pet

Các số dưới đây theo V2.1. Các hệ số được tác giả ghi là đề xuất, nhất là ở nhóm 4★ và 5★, vẫn là số để thử. Kỹ năng thường dùng 40 Mana cá nhân, tối đa một lần mỗi pet trong lượt. Ultimate dùng 100 Rage chung của đội. Chỉ pet đang sân thi triển. Trong lượt, có thể dùng cả hai nếu đủ tài nguyên rồi mới thực hiện nước ghép. Mana và Rage có trần 100. Ở PvE, mỗi pet vào trận với 18 Mana, đội có 0 Rage. Một đơn vị Mana trên bàn cho 6 Mana, một đơn vị Rage cho 8 Rage.

| Pet | Chiêu thường | Ultimate | Trường hợp phải kiểm chứng |
| --- | --- | --- | --- |
| Gem | **Crystal Guard** làm mới khiên bền 50 và tăng 35% đòn Kiếm kế tiếp trúng. | **Crystal Rush** gây 320% ATK đơn mục tiêu. | Switch giữ cả hai. Rush không tiêu buff Kiếm. Với Sunforge, hai phần tăng cho Kiếm cộng thành 53%. |
| Emberhorn | **Fire Breath** gây 180% ATK. | **Inferno Roar** gây 360% ATK. | Một mục tiêu, không gây đốt. Burning Field có lợi cho cả Emberhorn và địch Hỏa. |
| Coralfin | **Healing Wave** hồi 12% HP tối đa riêng của từng pet sống. | **Tidal Renewal** hồi 24% cho từng pet sống. | Hồi cả dự bị, chặn ở HP thiếu, người đã gục nhận 0. Honeybloom kích tối đa một lần sau lượt hồi cả đội. |
| Leafwing | **Leaf Ward** tạo khiên bền bằng 12% HP tối đa riêng của từng pet sống. | **Verdant Aegis** tạo 24% cùng nguồn Leafwing. | Cùng nguồn lấy lượng lớn hơn. Còn 200 khiên trên pet 1.000 HP, dùng Ward vẫn còn 200, qua Switch vẫn còn nếu chưa bị đánh. |
| Glimwing | **Spark Relay** cho mỗi đồng đội sống khác 12 Mana. | **Guiding Aurora** cho mỗi đồng đội sống khác 24 Mana rồi hồi 8% HP tối đa cho cả đội sống, gồm Glimwing. | Dự bị ở 28 Mana thành 40 nhờ Relay. Dự bị ở 95 chỉ nhận 5. Khi Glimwing đi một mình, Aurora vẫn hồi bản thân. |
| Ashclaw | **Cinder Roar** cho Infernal Armor trong 3 lượt phe sở hữu, giảm 25% sát thương thông thường, phản 15% HP thực mất từ đòn trực tiếp. | **Caldera Break** đặt Burning Field trong 5 lượt của hai phe, Hỏa +25% và Thủy −25% sát thương. | Giới hạn phản mỗi lượt đề xuất bằng 50% ATK. Khiên đỡ hết thì phản 0. Ultimate chỉ đổi trường, giữ trường khi Ashclaw gục. |
| Frostshell | **Ice Carapace** tạo khiên bền bằng 20% HP tối đa bản thân. Đòn trực tiếp đánh trúng khi có lớp băng gắn Chill 2 lượt. | **Glacier Bastion** gây 240% ATK và gắn Deep Chill 3 lượt nếu trúng. | Phương án thử giảm Mana từ ngọc 20% hoặc 35%. Đòn phá lớp băng vẫn bị Chill. Chill thường không đè Deep Chill. |
| Thornpaw | **Briar Mark** gây 120% ATK, gắn Seed 3 lượt. Đòn trực tiếp kế tiếp trúng của phe Thornpaw kích nổ thêm 80% ATK đã chốt khi gắn. | **Wild Hunt** gây 230% ATK và hồi 40% HP địch thực mất do riêng đòn này. | Đòn vừa gắn không tự nổ. Đồng đội có thể kích nổ khi Thornpaw dự bị. Phần bị khiên chặn, sát thương dư và vụ nổ đều loại khỏi lượng hút máu. |
| Duskfox | **Dusk Fang** gây 145% ATK, tăng lên 210% nếu trước đòn mục tiêu còn dưới 40% HP. | **Nightfall** gây 290% ATK, kết liễu khi địch còn dưới 5% sau đòn có mất HP. | Với HP tối đa 1.000, Fang dùng hệ số thấp ở 400 và hệ số cao ở 399. Nightfall xét 49 và 50 khác nhau. |
| Auralis | **Dawnveil** chọn pet sống có tỷ lệ HP thấp nhất, hồi 14% rồi tạo khiên bền 10% HP tối đa của chính pet đó. | **Aurora Sanctuary** hồi 16% và tạo khiên 12% một lần cho mỗi pet sống. Radiant Field tăng 15% sát thương phe Auralis trong 5 lượt của hai phe. | Hòa tỷ lệ HP thì ưu tiên pet đang sân, sau đó slot nhỏ hơn. Khi đầy HP vẫn có thể nhận lớp khiên. Radiant ghi đè Burning. |
| Noctyra | **Lunar Imprint** gây 135% ATK và gắn Lunar Mark 3 lượt. Đòn trực tiếp kế tiếp của Noctyra lên đúng mục tiêu được +25%. | **Eclipse Weave** gây 220% ATK, bỏ qua 30% lượng khiên hiện có khi có Mark, hưởng +25% nếu phần tăng còn. Kết liễu ở ≤12% HP sau một đòn có làm mất HP. | Theo câu chữ V2.1, mốc kết liễu độc lập với Mark. Thử riêng trường hợp thiếu Mark trước khi duyệt. Ultimate trúng tiêu Mark, kể cả khi phần tăng đã dùng cho Kiếm. |

## 4. Những gì đã kiểm tra ở PostgreSQL và trong mã

Ngày 05/12, truy vấn chỉ đọc trên PostgreSQL mà game-server đang cấu hình xác nhận **15/15 migration trong repo đã hoàn tất**. Có 5 bản ghi sở hữu thuộc 3 loài, 0 bản ghi sai giới hạn cấp hoặc EXP. Trong 20 vé trận hiện có, cả 20 mang `rules = 1`, có builds và seed. Đây là mẫu dữ liệu của môi trường kiểm tra. Bảy loài sưu tập có mã trong catalog và cơ chế cấp thưởng, nhưng DB đang kiểm tra chưa có mẫu sở hữu của chúng.

| Phần | Hiện trạng | Quyết định đề xuất |
| --- | --- | --- |
| Sở hữu và tăng cấp | `OwnedPet` có khóa chính `(profileId, species)`, chỉ mục duy nhất `(profileId, slot)`, slot 1–3 hoặc null. DB ràng buộc `exp ≥ 0`, `1 ≤ level ≤ levelCap`, giới hạn cấp thuộc 30/40/50/60. | Đọc base stats và hai skill bằng mã loài ổn định. Pet đã sở hữu sẽ có kỹ năng khi bật loài. Giữ nguyên cấp, EXP, slot và các vật phẩm người chơi đã dùng. |
| Gacha, thư, trang bị | `SummonPull` giữ kết quả lịch sử và phiên bản banner. Đồ đeo tham chiếu đúng pet của cùng hồ sơ qua khóa ngoại kép. Cột species là chuỗi, danh mục loài được kiểm tra trong ứng dụng. | Kiểm tra mọi mã loài từ pool, thư và roster theo catalog chung. Giữ nguyên biên nhận từng lượt quay, phần thưởng trùng và lịch sử. Không phát lại pet để mở kỹ năng. |
| Đội và hồ sơ | `isBattleSpecies` hiện chỉ nhận Gem, Emberhorn, Coralfin, Leafwing. Bộ lọc áp dụng ở cả Team Builder, chọn đồ và khi server dựng đội hình. Practice chọn bằng hệ, trong khi có nhiều pet trùng hệ. | Phân biệt “đã có trong catalog” với “đã sẵn sàng chiến đấu”. Chuyển lựa chọn Practice sang species ID, đọc lại cấu hình cũ theo ánh xạ normal→Gem, fire→Emberhorn, water→Coralfin, nature→Leafwing. Mở từng pet đồng thời ở UI và API. |
| Điều kiện kỹ năng | `castSkill` xử lý theo `skillType` của cả loài và nhánh riêng cho Gem. `guard/persistentGuard` chưa biểu diễn được nguồn Leafwing, Frostshell, Auralis hay lớp băng vừa vỡ. `Enemy` chưa có cờ miễn kết liễu. | Cho mỗi skill có danh sách hiệu ứng định kiểu và thứ tự giải quyết. Giữ trạng thái khiên theo nguồn, mark theo người dùng và mục tiêu, một field trên trận. Đặt thuộc tính miễn kết liễu trong cấu hình encounter và dummy bất tử. |
| Replay và phiên bản | `BattleStart` có stage, rules và JSONB team. Server cấp vé mới bằng rules 2 với `{team,builds,seed}`. API start hiện chưa trả rules. Complete chấp nhận 1/2 rồi cùng gọi `winsOpening` theo luật đang chạy. | Dùng `rules = 3` cho V2.1, trả rules cùng build và seed, cả client và server chọn cùng bộ luật. Bảo toàn bộ luật, thứ tự RNG, dữ liệu encounter và quy tắc AI tương ứng 1/2. Giữ fallback seed của vé cũ thiếu seed. Với phiên bản không hỗ trợ, yêu cầu bắt đầu trận mới trước khi chơi hoặc trao thưởng. |
| Lưu hiệu ứng | Bảng trận hiện lưu đầu vào để phát lại. Team snapshot chốt chỉ số thực tế và hiệu ứng bộ. | HP hiện tại, khiên, Mana/Rage, dấu, thời hạn và field được tái tạo từ seed và chuỗi hành động. Thay đồ hoặc lên cấp sau khi vào trận chỉ tác động vé sau. Nếu sau này có tiếp tục giữa trận, thiết kế checkpoint theo ticket/version riêng. |

**Khi nào đáng đổi schema?** Nếu mở nâng cấp từng chiêu theo tài khoản, có thể thêm bảng tiến độ với khóa `(profileId, species, skillId)`, hạng kỹ năng và khóa ngoại kép về OwnedPet. Nếu cần admin đổi cân bằng đang vận hành, cần danh mục kỹ năng/chỉ số có phiên bản xuất bản bất biến và mỗi vé ghim phiên bản đó. Cách này cho phép chỉnh mà không phát hành lại game, nhưng phải quản lý xuất bản, xác thực hiệu ứng và tải cùng phiên bản ở client. Với 22 chiêu cố định, catalog có kiểu trong core dùng chung với replay ít công bảo trì hơn.

[Prisma schema](../../apps/game-server/prisma/schema.prisma) · [Migration pet growth](../../apps/game-server/prisma/migrations/20261204000400_pet_growth/migration.sql) · [Catalog loài](../../packages/game-core/src/pets/catalog.ts) · [Skill hiện hành](../../packages/game-core/src/pets/skills.ts) · [API vào trận và nhận thưởng](../../apps/game-server/src/players/players.module.ts)

## 5. Các luật cần duyệt trước khi viết gameplay

| Lựa chọn | Phương án đề nghị thử | Lý do và đánh đổi |
| --- | --- | --- |
| Chill của Frostshell | Giảm **Mana từ ngọc** 20% / 35%, tính phần nguyên một lần sau khi gộp toàn bộ ngọc Mana của nước đi rồi chặn trần. Giữ nguyên Mana tức thời từ Glimwing/Prism Warden, Rage và chi phí skill. | Giảm SPD dễ diễn đạt nhưng hiện SPD chỉ quyết định ai đi đầu. Giảm Mana khiến đòn tăng lực của địch PvE đến muộn, vẫn cho đội đối phương đường đáp trả. Ví dụ 3 ngọc cho 18 Mana, còn 14 hoặc 11. |
| Khiên và xuyên khiên | Thử trần tổng bằng **30% max HP** cho tất cả nguồn. Khiên ngọc/đồ tạm hấp thụ trước, sau đó tới các lớp bền theo thứ tự được cấp. Khi hòa thứ tự, dùng ID nguồn ổn định. Cùng nguồn giữ max(cũ, mới) và chỉ tăng phần còn chỗ. Refresh không làm mất khiên nguồn khác. Noctyra có Mark bỏ qua `floor(30% × tổng khiên trước đòn)`, giữ nguyên phần bỏ qua. | Theo dõi nguồn cho phép Chill chỉ kích khi lớp băng còn lúc bắt đầu đòn. Trần chung ngăn ba pet bảo hộ chồng khiên vô hạn, nhưng có thể làm kỹ năng mới chỉ cấp một phần hoặc 0 khiên. Nếu quá thường xuyên, thử trần riêng cho khiên bền trong vòng cân bằng tiếp theo. |
| Đòn trúng và giảm sát thương | Trên luật mới, dùng thứ tự kiểm tra trúng → hệ số chiêu, buff/field, crit, hệ và DEF → giảm sát thương → làm tròn xuống → khiên → HP thực mất → kết liễu → hiệu ứng phụ. Dùng số nguyên điểm cơ bản ở ranh giới phần trăm. Nhân các lớp giảm độc lập, ví dụ Armor với Verdant cho 0,75 × 0,85. | Skill trực tiếp dùng chính sách trúng/crit theo chế độ. PvE hiện có crit của pet và né của pet trước đòn địch, địch hiện chưa có chỉ số né. Giữ phân phối RNG của vé cũ. Hồi, khiên, phản và nổ Seed không crit/né lần hai. Sát thương thứ cấp vẫn chịu quy tắc giảm và khiên phù hợp, không tạo thêm chuỗi phản, mark, hút máu hay hiệu ứng trang bị tấn công. |
| Lịch lượt và tử trận | Hiệu ứng theo pet trừ sau lượt phe sở hữu pet bị ảnh hưởng, kể cả dự bị, bỏ qua lượt vừa áp dụng. Field mới ghi đè field cũ, trừ sau mỗi lượt của bất kỳ phe nào kể từ lượt tiếp theo. Một pha có nhiều địch hoặc tạm dừng chọn pet thay thế chỉ trừ một lần khi pha hoàn tất. | Cast không tiêu lượt ghép. Switch tự nguyện trong PvE nhường cho địch một pha, có cooldown 3 lượt ghép; xử lý lượt mở màn và timeout riêng. Theo dõi pha hai phe vì `Battle.turn` hiện chủ yếu tăng theo vòng. Đề xuất phản công cần Ashclaw còn sống sau đòn và tổng phản giới hạn 50% ATK cho mỗi lượt phe gây đòn đến. |
| Dấu ấn và kết liễu | Mark gắn theo cặp người đặt/mục tiêu, giữ qua Switch. Seed lưu ATK ở lúc gắn, cho tồn tại đủ hạn nếu nguồn gục. Lunar gỡ khi Noctyra gục. Với Lunar lưu riêng còn dấu và còn lần +25%. Mark được tiêu khi Ultimate trúng. | Duskfox xét **<5%**, Noctyra xét **≤12%**, đều yêu cầu có HP thực mất. Đề xuất boss được đánh dấu rõ trong dữ liệu và dummy bất tử miễn kết liễu, vẫn chịu sát thương hợp lệ. Bản đọc sát V2.1 cho Noctyra kết liễu cả khi thiếu Mark. Một phương án khó hơn là buộc có Mark để kết liễu; chỉ chọn sau khi so số lần hạ mục tiêu không chuẩn bị. |

Khi địch chết vì đòn trực tiếp hoặc kết liễu, xử lý chết và trao thắng một lần, bỏ qua vụ nổ lên mục tiêu đã chết. Ví dụ kiểm thử xuyên khiên của V2.1 dùng ATK 100, địch 250/500 HP và 100 khiên. Có Mark và còn bonus, đòn gây 275, khiên hấp thụ 70, HP còn 45/500 trước khi xét kết liễu. Khiên 30 bị bỏ qua vẫn tồn tại ở bước xét HP. Với dummy bất tử, đo sát thương riêng và chặn kết liễu.

## 6. Cân bằng ban đầu và giới hạn của số liệu

### Tương quan từ công thức

Các phép tính trong bảng dùng cấp 1, mục tiêu trung tính, DEF 0, chưa mang đồ, chưa crit trừ khi có ghi rõ. Sát thương được làm tròn xuống cho từng lần gây sát thương. Đây là các mốc có thể đưa thẳng vào test khi viết luật mới.

| Tình huống | Kết quả | Ý nghĩa khi điều chỉnh |
| --- | --- | --- |
| Emberhorn, Gem, Duskfox và Noctyra dùng Ultimate | Emberhorn 468, Gem 368, Duskfox 388, Noctyra 299 hoặc 374 nếu còn +25%. Duskfox dùng chiêu thường được 194 ở ngưỡng cao và 281 dưới 40%. | Emberhorn giữ lợi thế trước boss miễn kết liễu. Lợi ích của Noctyra nằm ở phần khiên bỏ qua và ngưỡng HP kết liễu. |
| Ashclaw đi cùng Emberhorn | Inferno Roar tăng từ 468 lên 585 trong Burning Field. Nếu đánh địch Mộc có khắc hệ ×1,25 thì đạt 731. Với Ashclaw ATK 102, trần phản mỗi lượt là 51 HP trước xử lý phòng thủ của mục tiêu phản. | Field chiếm toàn bộ Ultimate và cũng giúp địch Hỏa. Đo bao nhiêu đòn tận dụng được trong 5 lượt hai phe, kể cả lượt phải dùng để đổi pet. |
| Thornpaw so với Emberhorn | Ở cấp 1, Mark + Seed cho 138 + 92 = 230 nếu đồng đội kích nổ, Fire Breath cho 234 ngay. Ở cấp 60 là 345 + 230 = 575 so với 599. | Emberhorn vẫn nhỉnh hơn về sát thương tức thời ở cả hai đầu đường tăng cấp. Thornpaw có thể chuyển sân sau khi gắn Seed. Đo tỷ lệ Seed nổ trước khi hết hạn rồi mới tăng hệ số Seed. |
| Coralfin, Leafwing và Auralis cùng hỗ trợ ba mục tiêu, mỗi mục tiêu 1.000 max HP | Nếu cả ba thiếu đủ máu và còn đủ chỗ khiên, Ultimate cho Coralfin 720 HP hồi, Leafwing 720 khiên, Auralis 480 hồi + 360 khiên và trường. Nếu chỉ một pet thiếu 400 HP, Wave hồi thực 120, Dawnveil hồi 140 và cấp thêm tối đa 100 khiên cho đúng pet đó. | Với Auralis cần theo dõi riêng hồi hữu ích, khiên được đánh vào và sát thương tăng từ trường. Nếu cả ba đều cao hơn healer hoặc protector chuyên dụng trong tình huống của họ, thử giảm buff trường trước. |
| Frostshell cấp 30 mang Prism Warden đủ bộ +9 | HP 2.200 + 770 = 2.970. Ice Carapace tạo 594 khiên, bộ thêm tối đa 178 khiên tạm khi sẵn sàng. Tổng 772 trên trần 891 lúc bắt đầu từ 0. | Kiểm tra thứ tự hấp thụ và làm mới khi đang có Leaf Ward. Theo dõi số lần làm chậm đòn dùng Mana thực tế của địch. |
| Noctyra cấp 30 mang Eclipse Regent đủ bộ +9 | ATK 236 + 66 = 302, SPD 120,8 + 6 = 126,8, crit 27,17%, sát thương crit 194,68%. Có thể đi trước Elderbloom SPD 118. | Đo tương tác giữa bonus Mark, lần cộng 24% của bộ ở ≤40% HP và kết liễu. Tránh tính damage dư vào giá trị thực của chiêu. |
| Gem mang khiên cố định 50 | Khiên bằng 5% HP cấp 1, 3,14% ở cấp 30 và 2,26% ở cấp 60 khi chưa mang đồ. | Giữ đúng 50 theo tài liệu. Đo giá trị buff Kiếm và lượng khiên hấp thụ trước khi cân nhắc đổi sang % HP. |

### Đối chứng tăng trưởng theo loài

Mỗi hàng dùng 200 seed ghép cặp trên cùng màn, trang bị và chiến thuật. Các cột ghi số trận thắng trước và sau khi áp dụng hệ số theo loài. Cấp 1 chơi với đồ trống. Cấp 30 và 60 trang bị đủ bộ +6 và +9 cho pet dẫn đầu.

| Màn gốc | Đội hình theo thứ tự và bộ của pet dẫn đầu | Cấp 1 | Cấp 30 | Cấp 60 |
| --- | --- | ---: | ---: | ---: |
| 2 | Coralfin, Emberhorn, Gem · Honeybloom | 176 → 176 | 200 → 200 | 200 → 200 |
| 4 | Gem, Emberhorn, Leafwing · Sunforge Sovereign | 199 → 199 | 200 → 200 | 200 → 200 |
| 8 | Leafwing, Emberhorn, Coralfin · Verdant Sentinel | 4 → 4 | 135 → 120 | 191 → 180 |
| 10 | Emberhorn, Coralfin, Gem · Eclipse Regent | 200 → 200 | 200 → 200 | 200 → 200 |

Ở màn 8, đội dẫn bằng Leafwing giảm 7,5 điểm phần trăm tỉ lệ thắng ở cấp 30 và 5,5 điểm ở cấp 60. Số lượt trung vị trong các trận thắng là 13 ở cấp 30 và tăng từ 9 lên 11 ở cấp 60. Trong hai lượt đối chứng trên cùng màn với Emberhorn dẫn đầu, đội thắng 200/200 ở cả hai công thức tại cấp 20 đồ trống và cấp 30 mang Eclipse Regent +6. Kết quả riêng cho đội hình và chiến thuật đã chạy. Bảy loài sưu tập đã kiểm tra chỉ số ở mọi cấp và sẽ cần đối chứng thực chiến sau khi có bộ kỹ năng.

Khi tách riêng thay đổi ở màn 8 cấp 30, chỉ thay ATK, chí mạng và sát thương chí mạng cho cả đội cho 122/200 trận thắng. Chỉ thay HP và Né cho 136/200. Mức giảm chủ yếu đến từ nhóm chỉ số tấn công trong cấu hình này. Ở các bài thử tăng HP và ATK địch để đưa tỉ lệ thắng nền về khoảng 30–70%, đội dẫn bằng Coralfin hoặc Leafwing giảm 9–15,5 điểm phần trăm ở cấp 30 và 60. Đội dẫn bằng Gem hoặc Emberhorn có mức chênh từ −0,5 đến +5,5 điểm.

### Đối chứng chỉ số cấp 1 của Coralfin trước đợt tăng trưởng theo loài

Thử riêng thay đổi chỉ số Coralfin trên cùng seed, cùng luật trận hiện hành và trang bị trống, pet cấp 1. Trong bảng đầu, Coralfin đứng đầu, sau đó là Leafwing và Gem. Có 96 seed cho mỗi cấu hình ở mỗi màn. Cột lượt là trung vị trong các trận thắng. Hồi hữu ích là HP thật sự hồi từ hai chiêu Coralfin, trung bình trên tất cả trận.

| Chỉ số Coralfin | Màn 2 · thắng / 96 | Lượt thắng trung vị | Hồi hữu ích / trận, màn 2 | Màn 4 · thắng / 96 | Màn 8 · thắng / 96 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 800 HP / 100 ATK hiện hành | 79 | 11 | 171,1 | 0 | 0 |
| 1.060 HP / 90 ATK | 77 | 14 | 186,9 | 0 | 0 |
| **1.060 HP / 96 ATK** | **81** | **13** | **177,5** | **0** | **0** |
| 1.060 HP / 100 ATK | 88 | 12 | 158,1 | 0 | 0 |

Ở màn 2, mức 96 ATK chuyển 6 seed thua thành thắng và 4 seed thắng thành thua. Mức 90 kéo dài trận, còn 100 làm tỷ lệ thắng tăng 9/96 so với bản hiện hành. Chọn **96 ATK** làm mốc thử cho vai trò healer. Ở màn 8, cấu hình đề xuất hồi trung bình 684,9 HP so với 618,1 cũ nhưng đội vẫn chạm đáy tỷ lệ thắng. Tăng hồi thêm chưa giải quyết được bài toán hạ địch trong giới hạn 20 lượt.

Đối chứng đội hình ở màn Mộc dùng Coralfin, Emberhorn và Gem. Cho Coralfin nhường sân cho Emberhorn ở lượt 2 khi có thể. Với 48 seed/màn, cả cấu hình hiện hành và đề xuất đều thắng **48/48 ở màn 4**, trung vị 6 lượt, và **48/48 ở màn 8**, trung vị 8 lượt. Phép thử đồng thời đổi một thành viên và chiến thuật luân phiên. Tỷ lệ thắng ở hai cực trong các đội này cần được bổ sung bằng các trận khó vừa sức khi xét hiệu quả từng pet.

**Cách lặp lại đối chứng.** Dùng `createStoryBattle` với encounter gốc và `applyOpeningMove` trong core. Seed thứ i là `(Math.imul(i + 1, 2654435761) + stage) >>> 0`, i bắt đầu từ 0. Mỗi nước chọn tổng số ngọc theo trọng số giống [công cụ cân bằng trang bị](../../scripts/check-equipment-balance.mjs), bỏ thưởng bộ. Kiếm 5, Mana 2 hoặc 0,5 từ 85 Mana, Rage 2,5 hoặc 0,5 từ 92 Rage, Hồi 4,5 khi HP ≤72% và 0,5 ở trên, Khiên 5 trước đòn heavy chia hết cho 3 lượt và 1 ở lượt khác. Nếu hòa, lấy nước đầu theo thứ tự `legalMoves`. Dùng Ultimate trước chiêu thường khi đủ tài nguyên. Coralfin chờ có pet sống dưới 45% HP cho Ultimate hoặc thiếu ít nhất 80 HP cho chiêu thường. Ưu tiên đổi khi pet đang sân dưới 24% HP, có dự bị sống trên 30% và nhiều HP hơn. Đợt này đã chạy bộ luật thật cho bốn pet hiện hữu. Số liệu của bảy pet mới ở bảng công thức là đối chứng thiết kế, chưa có tỷ lệ thắng thực chiến.

## 7. Thứ tự triển khai và nghiệm thu

| Giai đoạn | Việc cần làm | Điều kiện hoàn tất |
| --- | --- | --- |
| 1. Cố định phiên bản và dữ liệu | Chốt bảng chỉ số, quyết định mục 5 và cờ boss cho từng encounter. Tập hợp metadata, chỉ số, skill và trạng thái mở trận của từng species. Ghim rules ở start, replay, AI và snapshot. | Mỗi loài có đúng hai skill hợp lệ. Kiểm đủ 59 lần tăng cấp cho từng loài, lên nhiều cấp một lần, EXP dư sau đột phá và từ chối tiêu vật phẩm ở cấp 60. Build server khớp màn Pets cả khi mặc đồ +9. Vé 1/2 vẫn phát lại ra kết quả cũ bằng fixture, kể cả trường hợp seed vắng. Vé 3 phát hành cùng thông tin phiên bản client cần dùng. |
| 2. Nền combat và 5 pet đầu | Tái sử dụng các hàm sát thương, hồi, hiệu ứng bộ. Bổ sung ngữ cảnh nguồn, đích, lượng khiên chặn, HP mất, loại trực tiếp/thứ cấp. Triển khai lớp khiên nguồn, luồng cấp Mana, Gem, Emberhorn, Coralfin, Leafwing, Glimwing. | Kiểm chứng khiên qua Switch, làm mới cùng nguồn, dự bị/đã gục, trần Mana và 0 hồi dư. So kết quả AI mô phỏng với resolver thật, state thử độc lập khi các lớp khiên/mark là cấu trúc lồng. |
| 3. Nhóm 4★ | Thêm bộ đếm hai phe và field trước khi mở Ashclaw, sau đó Frostshell, Thornpaw, Duskfox. Test cơ chế khống chế lên đường xử lý ngọc của địch PvE. | Không phát sinh vòng lặp phản. Đòn phá băng vẫn gắn Chill. Seed nổ đúng một lần. Test mốc 399/400 và 49/50 trên 1.000 HP. Boss chịu damage thường và miễn kết liễu. |
| 4. Nhóm 5★ và đối kháng | Nối chọn mục tiêu tỷ lệ HP thấp nhất, Radiant Field, bonus Mark dùng một lần, xuyên khiên theo lượng khiên. Kiểm tra tương tác trang bị và khắc hệ Quang/Ám. | Test hòa slot, thay field, mốc 120/121 trên 1.000 HP, đòn chỉ phá khiên, trượt, hết hạn khi dự bị, bên đặt dấu bị hạ. Kiểm chứng sát thương, lượt và RNG khớp client/server trên cùng seed. |
| 5. Từ sở hữu đến vào trận | Nối roster → Pets → đội hình → Practice → PvE cho từng loài đã hoàn tất. Dùng đúng ảnh loài ở mọi nơi, bao gồm khi chưa có animation riêng. HUD thể hiện nguồn khiên, mark cùng số lượt và field của phe nào. | Pet đã sở hữu, cấp mới và quay trùng đều hoạt động trên DB kiểm thử. Client chọn được hai loài cùng hệ. Mặc đồ, đổi slot, lên cấp sau khi tạo vé, tải lại và gửi hoàn thành lặp đều giữ đúng đội đã chốt và chỉ thưởng một lần. |
| 6. Chạy cân bằng trước khi mở rộng | So cùng seed trên màn 2/4/8/10, mục tiêu trung tính/khắc hệ, boss miễn execute và dummy có thể bị hạ. Cấp pet 1/30/60, đồ trống hoặc cùng set +0/+6/+9. Kiểm tra cả bộ rời, nhất là Eclipse Regent, Prism Warden và Honeybloom. | Tối thiểu 200 seed ghép cặp cho mỗi so sánh quyết định. Ghi số trận thắng, trung vị lượt, tỷ lệ thua vì đủ 20 lượt, damage/HP hồi/khiên hấp thụ thực, lần nạp đủ 40 Mana, lần execute hữu dụng. Chọn cấu hình đối chứng có tỷ lệ thắng 30–70% để tránh sàn/trần. |

**Tiêu chí để chỉnh số ở vòng thử.** Giữ đội hình và người điều khiển cố định, thay đúng một pet hoặc một hệ số mỗi lần. Với đội đầu game cố định, xem lại nếu tỷ lệ thắng thay đổi quá 5 điểm phần trăm hoặc trung vị kéo dài hơn 2 lượt. Với pet cùng vai trò, xem lại nếu một lựa chọn dẫn trên 10 điểm phần trăm ở phần lớn tình huống, sau khi xem độ bất định của chênh lệch ghép cặp. Với Coralfin/Leafwing/Auralis, so riêng khi nhiều pet thiếu HP, trước đòn mạnh và khi cần cứu một mục tiêu. Với Duskfox/Noctyra, so cả mục tiêu đầy máu, thấp máu, có khiên và boss. Ưu tiên tinh chỉnh điều kiện hoặc hệ số của cơ chế tạo chênh lệch trước khi đổi tăng trưởng của cả 11 loài.

Nguồn bổ sung trong repo gồm [luật nguyên tố và phòng thủ](../../packages/game-core/src/combat/elements.ts), [mô phỏng AI](../../packages/game-core/src/ai/evaluation.ts), [hiệu ứng bộ trang bị](../../packages/game-core/src/equipment/effects.ts), [cấu hình các màn mở đầu](../../packages/game-core/src/campaign/campaign.ts) và [kế hoạch kỹ năng/kho trước V2.1](PET_SKILLS_AND_INVENTORY_PLAN.md). Khi hai bản mô tả kỹ năng khác nhau, kế hoạch này dùng V2.1.
