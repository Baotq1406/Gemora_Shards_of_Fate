# Kế hoạch triển khai 22 kỹ năng pet Gemora V2.1

Ngày 07/12/2026 · Trạng thái **đã triển khai luật V2.1 cho Practice và vé PvE mới**.

Nguồn chính là [Pet Skill Design V2.1, trang 2–13](Gemora_Pet_Skill_Design_V2.1_Detailed.docx). Dùng [kế hoạch chỉ số và dữ liệu](PET_SKILL_STATS_AND_DATABASE_PLAN.md) cho bảng tăng trưởng, phương án phiên bản và phương pháp đo. Các giá trị ghi **đề xuất** dưới đây vẫn cần duyệt và thử trong game.

**Đích đến** là cho người chơi dùng đủ 11 pet trong Practice và PvE, mỗi pet có một chiêu thường và một Ultimate. Các quái ở Whispering Woods là đối thủ để kiểm tra tương tác. V2.1 không định nghĩa bộ chiêu riêng cho từng quái của bản đồ. Giữ nguyên luật ghép, sinh ngọc, chỉ số cơ bản, gacha và tiến độ tài khoản.

## Kết quả triển khai

- Mở đội hình, trang bị và hai chiêu cho cả 11 loài. HUD đọc hiệu ứng từ state của trận. Bảy pet Shrine dùng ảnh hiện có khi thiếu atlas riêng.
- Chọn Chill giảm Mana từ ngọc, trần khiên 30% HP, Ashclaw phản khi còn sống, Seed lưu ATK và Noctyra kết liễu ở ≤12% kể cả khi chưa có Lunar Mark. Elderbloom và dummy bất tử miễn kết liễu.
- Vé PvE luật 3 trả phiên bản cùng seed và build. Vé 1/2 tiếp tục dùng resolver cũ. Schema dữ liệu giữ nguyên.
- Mô phỏng nội bộ với 200 seed ghép cặp cho mỗi màn 4 và 8, đội Leafwing, Emberhorn, Gem cấp 1, không đồ. Hai luật đều thắng 200/200 ở màn 4 và 199/200 ở màn 8, với trung vị lần lượt 7 và 8 lượt. Đội Noctyra, Glimwing, Auralis cấp 30 trên luật 3 thắng 200/200 ở màn 10 với trung vị 5 lượt. Các mẫu này kiểm tra luồng chiến đấu, còn quá dễ để kết luận cân bằng giữa các pet.

## 1. Đối chiếu trước triển khai

Đưa **Gem, Emberhorn, Coralfin, Leafwing và Glimwing** vào bản thử Practice đầu tiên. Bốn pet đang chơi được dùng để đối chiếu luật cũ. Glimwing kiểm chứng toàn bộ đường đi của một pet mới, từ chọn loài đến nạp Mana dự bị, mặc đồ và phát lại trận. Chỉ mở PvE khi client và server đã cùng hiểu phiên bản mới.

| Điểm kiểm tra | Quan sát trên code hiện tại | Việc phải làm |
| --- | --- | --- |
| [Danh mục](../../packages/game-core/src/pets/catalog.ts) và [kỹ năng](../../packages/game-core/src/pets/skills.ts) | Có 11 loài trong `petCatalog`, chỉ 4 loài trong `SPECIES` và 8 chiêu trong `SPECIES_SKILLS`. | Dùng lại chỉ số sẵn có. Bổ sung 14 chiêu, chuyển 8 chiêu cũ sang cấu hình từng chiêu, mở loài theo đợt. |
| [Thực thi](../../packages/game-core/src/battle/battle.ts) | `castSkill` phân nhánh theo `skillType` của cả loài và ngoại lệ Gem. Một số chiêu mới vừa hồi, vừa cấp khiên, vừa đổi môi trường. | Tách kiểm tra quyền dùng, chi phí và thứ tự hiệu ứng. Giữ các điểm gọi `useSkill`, `useUltimate`. |
| Khiên Leafwing | Thử trên Gem dự bị 1.000 HP, bắt đầu từ 0 khiên, dùng Aegis → Ward → ghép Mana trước dummy không đánh. Đo được **240 → 300 → 0**. V2.1 yêu cầu **240 → 240 → 240**. | Viết ca hồi quy trước. Thêm lớp khiên theo nguồn và chỉ xóa lớp tạm khi hết pha. |
| [Practice](../../packages/game-core/src/practice/settings.ts) và [giao diện](../../apps/game-client/src/battle/ui/practice-ui.ts) | Chọn theo hệ và tìm pet đầu tiên có hệ đó. Emberhorn và Ashclaw đều là Hỏa. | Chuyển lựa chọn sang mã loài. Đọc cấu hình cũ bằng ánh xạ cố định normal → Gem, fire → Emberhorn, water → Coralfin, nature → Leafwing. |
| [AI](../../packages/game-core/src/ai/evaluation.ts) | Mô phỏng sao chép nông hero/địch và tự đặt lại khiên trước lượt đáp trả. | Dùng chung xử lý kết thúc pha, sao chép riêng các mảng khiên, trạng thái và field. Không để một nước giả lập làm đổi nước khác hoặc RNG thật. |
| [PvE](../../apps/game-server/src/players/players.module.ts) | Vé mới dùng luật 2. Server chấp nhận 1/2 rồi gọi chung `replayOpeningVictory`. API bắt đầu trận chưa trả phiên bản. | Ghim luật của vé trước khi thay đổi kết quả chiến đấu. Duy trì phát lại vé cũ và biên nhận đã cấp. |

Đã chạy bộ kiểm thử gốc `npm run test -w @gemora/game-core` với kết quả **82/82 đạt**. Đây là mốc đối chiếu cho hành vi hiện tại. Bài thử Leafwing ở trên được chạy riêng, chưa nằm trong bộ test.

## 2. Danh sách triển khai theo pet

Các ca tính sát thương dùng ATK 100, DEF 0, hệ trung tính, đòn trúng, không chí mạng và không trang bị trừ khi ghi khác. Tỷ lệ hồi và khiên tính trên HP tối đa **của từng người nhận còn sống**, gồm dự bị khi nhắm cả đội. Không hồi sinh hoặc chuyển hồi dư thành khiên.

### Đợt 1 · Starter và 3★

| Pet | Chiêu thường | Ultimate | Điều kiện nghiệm thu |
| --- | --- | --- | --- |
| Gem | **Crystal Guard** cho 50 khiên bền và +35% cho lần Kiếm trúng kế tiếp. | **Crystal Rush** gây 320% ATK, giữ buff Kiếm. | Còn 20 khiên dùng lại lên 50. Đổi ra vào vẫn giữ buff. Kiếm cơ sở 120 thành 162 đúng một lần. Đề xuất trượt không mất buff. |
| Emberhorn | **Fire Breath** gây 180% ATK lên một địch. | **Inferno Roar** gây 360% ATK lên một địch. | Ba mục tiêu chỉ một mục tiêu mất HP, không đốt hoặc lan. Khi có Burning Field theo đề xuất, Roar gây 450. |
| Coralfin | **Healing Wave** hồi 12% cho cả đội. | **Tidal Renewal** hồi 24% cho cả đội một lần. | Đội 1.000/800/600 HP tối đa, thiếu đủ HP, nhận 120/96/72 hoặc 240/192/144. Thiếu 50 chỉ nhận 50. Bỏ qua pet gục. |
| Leafwing | **Leaf Ward** cấp 12% khiên bền cả đội. | **Verdant Aegis** cấp 24% cùng nguồn Leafwing. | Cùng nguồn giữ giá trị lớn hơn. Ward trên 90 lên 120, trên 200 giữ 200 với 1.000 HP tối đa. Khiên còn qua Switch và hết pha. |
| Glimwing | **Spark Relay** nạp 12 Mana cho từng đồng đội sống trừ mình. | **Guiding Aurora** nạp 24 Mana như trên rồi hồi 8% HP cả đội, gồm mình. | Dự bị 92/30 Mana → 100/42 → 100/66. Không tự tung chiêu, không sinh Rage dư. Khi chỉ còn Glimwing, Ultimate vẫn hồi máu. |

### Đợt 2 · 4★

| Pet | Chiêu thường | Ultimate | Điều kiện nghiệm thu |
| --- | --- | --- | --- |
| Ashclaw | **Cinder Roar** bật Infernal Armor 3 lượt phe mình. Đề xuất giảm 25% sát thương thông thường, phản 15% HP thực mất do đòn trực tiếp, tối đa 50% ATK mỗi lượt phe đánh. | **Caldera Break** tạo Burning Field 5 lượt hai phe, không gây sát thương ngay. Đề xuất Hỏa +25%, Thủy −25% cho cả hai bên. | Đòn 200 → 150 sau giảm → khiên chặn 50 → mất 100 HP → phản 15. Hấp thụ hết thì không phản. Dùng lại làm mới. Field còn khi Ashclaw gục. |
| Frostshell | **Ice Carapace** tạo khiên băng 20% HP bản thân. Khi trúng đòn lúc còn lớp băng, gắn Chill 2 lượt lên người đánh. | **Glacier Bastion** đề xuất 240% ATK và Deep Chill 3 lượt. Đề xuất B giảm Mana từ ngọc lần lượt 20% và 35%. | Đòn phá băng vẫn gắn Chill, đòn trượt thì không. Chill không hạ cấp Deep Chill. Gói 40 Mana còn 32 hoặc 26. Kiểm tra riêng đường cộng Mana cho địch PvE. |
| Thornpaw | **Briar Mark** gây 120% ATK, gắn Seed. Đề xuất 3 lượt, nổ thêm 80% ATK đã lưu khi đặt, do đòn trực tiếp trúng kế tiếp của cùng phe. | **Wild Hunt** gây 230% ATK. Đề xuất hồi 40% HP thực mất bởi chính đòn này. | Đòn đặt không tự kích. Đồng đội đánh trúng kích một lần. Không nổ trên mục tiêu gục. Khiên chặn 80 còn mất 150 thì hồi 60. Nếu địch chỉ còn 30 HP thì hồi 12. |
| Duskfox | **Dusk Fang** gây 145% ATK khi HP trước đòn ≥40%, 210% khi dưới 40%. | **Nightfall** gây 290% ATK, kết liễu khi đòn làm mất HP và HP còn dưới 5%. | Với 1.000 HP tối đa, trước Fang 400/399 chọn 145/210. Sau Nightfall 50/49 thì sống/bị kết liễu. Không tính khiên vào tỷ lệ HP. |

### Đợt 3 · 5★

| Pet | Chiêu thường | Ultimate | Điều kiện nghiệm thu |
| --- | --- | --- | --- |
| Auralis | **Dawnveil** hồi 14% rồi cấp 10% khiên cho pet sống có tỷ lệ HP thấp nhất. Đề xuất nếu hòa ưu tiên đang sân, sau đó theo slot. | **Aurora Sanctuary** hồi 16% và cấp 12% khiên cả đội một lần. Radiant Field 5 lượt, đề xuất +15% sát thương cho phe Auralis. | Chọn 300/1.000 trước 200/500, hồi 140 và cấp 100 khiên. Đòn 200 thành 230 cho đúng phe. Ghi đè Burning Field, không lặp hồi mỗi lượt. |
| Noctyra | **Lunar Imprint** gây 135% ATK, đánh dấu 3 lượt. Đòn trực tiếp kế tiếp của chính Noctyra lên đúng mục tiêu được +25% một lần. | **Eclipse Weave** gây 220% ATK. Có Mark thì bỏ qua 30% khiên hiện tại, nhân 1,25 nếu còn bonus. Kết liễu khi mất HP và còn ≤12%. | Địch 250/500, khiên 100, đủ Mark và bonus → sát thương 275, chặn 70, còn 45 HP và 30 khiên trước kết liễu. Kiểm tra 120/121 trên 1.000 HP. Đồng đội không dùng bonus. |

## 3. Các lựa chọn đã áp dụng cho V2.1

| Quyết định | Khuyến nghị thử | Đánh đổi |
| --- | --- | --- |
| Năng lượng | Giữ Mana riêng tối đa 100, chiêu thường 40 Mana, mỗi pet một lần mỗi lượt. Rage chung tối đa 100, Ultimate tiêu 100. Chỉ pet đang sân còn sống được dùng. Cast không kết thúc lượt, có thể dùng cả hai chiêu nếu đủ. | Dễ so với bản cũ. Noctyra có thể đặt dấu và dùng Ultimate ngay cùng lượt, cần đo sức mạnh combo này. |
| Frostshell | Chọn B, giảm Mana từ ngọc sau khi gộp cascade, làm tròn xuống một lần trước khi chặn trần. Không ảnh hưởng Rage, Glimwing hoặc Prism Warden. | A giảm SPD chỉ có ý nghĩa nếu thay đổi cách xếp lượt. B có hiệu quả giữa trận nhưng yếu trước đối thủ ít dùng Mana. |
| Khiên | Thử trần chung 30% HP. Cùng nguồn lấy max, chỉ thêm phần còn chỗ. Tiêu khiên tạm từ ngọc/đồ trước rồi lớp bền cũ nhất. Xuyên bỏ qua phần nguyên của 30% tổng khiên, giữ phần bỏ qua. | Hạn chế chồng khiên, đôi lúc Guard không đủ chỗ nhận 50. Nếu cần bảo đảm luôn đủ 50 cho Gem, thử trần riêng cho lớp bền và đo lại. Dù chọn cách nào cũng chặn phần cấp thêm ở mức tối thiểu 0. |
| Trúng, crit, làm tròn | Giữ chính sách theo chế độ. PvE hiện cho pet crit và né đòn địch, chưa có né riêng của quái. Dùng điểm cơ bản và lấy phần nguyên sau các hệ số. Phản, nổ Seed, hồi và khiên không tung lại crit/né. | Giữ kết quả dễ giải thích. Thêm né cho quái sẽ tác động cân bằng và thứ tự RNG, nên tách riêng nếu cần. |
| Phản và dấu khi nguồn gục | Ashclaw chỉ phản nếu sống sau đòn. Seed lưu ATK và còn đến hết hạn. Lunar mất khi Noctyra gục. Tách trạng thái còn Mark và còn bonus. Chỉ tiêu Mark khi Ultimate trúng đúng mục tiêu. | Tránh phản chết dây chuyền. Seed vẫn hữu ích sau Switch, Lunar phải do chính Noctyra khai thác. |
| Kết liễu | Đề xuất boss và dummy bất tử miễn kết liễu, vẫn tính sát thương hợp lệ. Gắn cờ rõ theo encounter, đề nghị Elderbloom màn 10 là boss đầu tiên. Theo câu chữ V2.1, cho Noctyra xét ≤12% kể cả khi thiếu Mark. | Bắt buộc Mark sẽ tăng giá trị chuẩn bị và giảm khả năng kết liễu ngay khi đổi vào. So hai biến thể trước khi thay ngưỡng. |
| Vé PvE | Dùng luật 3 cho trận mới với API trả `rules`. Giữ cách giải quyết cũ cho vé 1/2, gồm AI, encounter và RNG. | Tốn thêm ca kiểm thử so với hủy vé cũ, nhưng người chơi đang đánh có thể nhận thưởng theo đúng luật đã bắt đầu. |

## 4. Kiến trúc và thứ tự xử lý

Dùng cấu hình có kiểu cho từng chiêu và các hàm xử lý dùng chung trong `packages/game-core/src`. Mỗi chiêu mô tả mục tiêu, các bước theo thứ tự và điều kiện riêng. Không cần một lớp cho từng loài hay một ngôn ngữ kịch bản mới.

| Nơi sở hữu | Công việc |
| --- | --- |
| `pets/catalog.ts`, `pets/skills.ts`, `pets/stats.ts` | Một nguồn chỉ số cho 11 loài. Kiểm tra mỗi loài được mở có đủ hai chiêu, mô tả và quy tắc chọn mục tiêu. Tách quyền ra trận khỏi việc sở hữu pet. |
| `battle/battle.ts`, `battle/types.ts`, dự kiến `battle/skill-executor.ts` | Kiểm tra hành động trước khi trừ tài nguyên, dùng trạng thái bản sao, thực thi đúng thứ tự, gọi hiệu ứng trang bị một lần và trả `Outcome` với `Frame` sẵn có. Lệnh bị từ chối giữ nguyên state và seed. |
| `combat/elements.ts`, dự kiến `combat/shields.ts`, `combat/status-effects.ts` | Dùng chung đường tính đòn đánh cho hai phe. Ghi nguồn, đích, loại đòn, khiên trước đòn, lượng chặn, HP mất thực, trạng thái hạ gục. Quản lý khiên theo nguồn, thời hạn và field duy nhất của trận. |
| `equipment/effects.ts`, `ai/evaluation.ts`, `ai/simulation.ts` | Cập nhật cả cấp khiên từ đồ, hồi phụ và mô phỏng. Kiểm tra Honeybloom, Prism Warden, Tideguard, Verdant Sentinel, Eclipse Regent, Frostfin và Sunforge. AI vẫn chọn nước ghép, không tự cấp 22 skill cho quái bản đồ. |
| `campaign/campaign.ts`, `campaign/opening.ts`, server `players/` và `api/`, client `api/` và `campaign/` | Truyền cờ miễn kết liễu, phiên bản luật và đội hình đã chốt. Tái tạo trạng thái từ seed và các lệnh hiện có. Dùng lại `BattleStart.rules` và JSON đội hình, chưa cần migration cho skill cố định theo loài. |
| Client `team/`, `battle/ui/`, `battle/effects/`, `battle/battle-presenter.ts` | Hiển thị chiêu từ cùng cấu hình với core, số lượt trên buff/debuff, khiên theo nguồn và field kèm phe hưởng lợi. Dùng ảnh Shrine hiện có cho 7 pet khi thiếu clip riêng. Kiểm tra đường dẫn Auralis và tránh tải atlas không có. Motion tắt vẫn hiển thị kết quả cuối. |

**Một đòn trực tiếp** đi qua các bước sau.

1. Xác định nguồn, mục tiêu, tỷ lệ HP trước đòn, lớp băng còn hay không và dấu có từ trước. Xét trúng theo chế độ. Nếu trượt, bỏ qua các hiệu ứng yêu cầu trúng.
2. Tính sức mạnh theo hệ số chiêu, buff, field, khắc hệ, crit, DEF và giảm sát thương. Không nhân khắc hệ hai lần. Nếu có Armor và Verdant, đề xuất nhân lần lượt 0,75 và 0,85.
3. Xử lý xuyên và hấp thụ khiên, trừ HP tối đa bằng HP còn lại. Lưu riêng lượng mất bởi đòn gốc. Xét kết liễu đúng một lần nếu HP thực giảm và mục tiêu còn sống.
4. Xử lý hút máu theo đòn gốc, phản và Seed đủ điều kiện. Không dùng sát thương dư, kết liễu hay Seed để hồi thêm. Hiệu ứng thứ cấp không sinh thêm phản, Seed hoặc proc tấn công. Không nổ trên đích đã gục. Chỉ gắn dấu mới sau khi xét dấu cũ.
5. Cập nhật sống/chết và thắng/thua một lần, kể cả khi chính địch bị phản hạ trong pha địch. Dừng các hành động còn lại của bên đã gục. Phát sự kiện có nguồn và đích để HUD, log và thống kê Practice ghi đúng lượng thực nhận.

**Cách đếm lượt** dùng mốc kết thúc pha của mỗi phe. `Battle.turn` tiếp tục phục vụ vòng hiện hành và giới hạn 20 lượt. Không dùng riêng biến này để đếm field.

- Hiệu ứng trên pet giảm sau pha của phe sở hữu pet bị ảnh hưởng, kể cả dự bị. Bỏ qua pha vừa áp dụng. Field mới thay field cũ và còn sau khi người tạo gục.
- Ví dụ Ashclaw đặt field rồi Switch ở pha người chơi P1. Cuối P1 còn 5. Sau các pha địch E1, P2, E2, P3, E3 lần lượt còn 4, 3, 2, 1, 0. Đòn trong E3 vẫn hưởng field.
- PvE Switch tự nguyện và timeout đều kết thúc pha người chơi. Đổi miễn phí trong Practice, bấm skill, swap sai, từng đợt cascade và từng frame không tự trừ lượt. Tạm dừng chọn pet thay thế rồi tiếp tục cùng pha địch chỉ trừ một lần. Kiểm tra cả địch đi trước và nhiều dummy.

## 5. Chia công việc thành các bản có thể kiểm tra

| Mốc | Phần bàn giao | Điều kiện chuyển bước |
| --- | --- | --- |
| 0 · Khóa hành vi cũ | Lưu các trận mẫu luật 1/2, gồm vé thiếu seed, địch đi trước, Leafwing, trang bị, Switch và timeout. Bổ sung đường chọn luật 3 trong core, API và client nhưng chưa phát vé mới đại trà. | Replay giữ kết quả và RNG cũ. Phiên bản không hỗ trợ yêu cầu bắt đầu lại rõ ràng. Gửi lại biên nhận cũ không phát thưởng lần hai. |
| 1 · Practice với 5 pet | Thực thi chiêu theo cấu hình, khiên nhiều nguồn, hồi, Mana, chọn loài và hiển thị ảnh. Đưa 5 pet đợt 1 vào Practice. | Qua ca Leafwing 240 → 240 → 240 và toàn bộ ca đợt 1. Glimwing dùng được với đội một, hai và ba pet. Tắt Motion giữa chiêu vẫn đúng state. |
| 2 · PvE với 5 pet | Nối lựa chọn đội, trang bị, xác minh sở hữu trên server, AI dùng chung luật, replay và biên nhận. | Từ pet đã sở hữu → trang bị → xếp đội → mở trận → thắng → nhận thưởng đúng một lần. Đổi đồ sau khi mở trận không thay build của vé đó. |
| 3 · Ashclaw và Frostshell | Thêm bộ đếm theo pha, sát thương thứ cấp, field, phản, lớp băng và giảm Mana cho cả hai phe. | Emberhorn + Ashclaw cùng vào được Practice. Test field theo ví dụ P1–E3, phản không lặp, Chill khi vỡ khiên, 3 ngọc Mana cho 18 → 14 hoặc 11. |
| 4 · Thornpaw và Duskfox | Thêm dấu có nguồn/đích, hút máu thực nhận và kết liễu. | Đồng đội kích Seed sau Switch. Không dùng Seed để hút thêm máu. Test sát ngưỡng, đòn chỉ phá khiên, boss và dummy bất tử. |
| 5 · Auralis và Noctyra | Thêm chọn theo tỷ lệ HP, thay field, hai trạng thái Lunar, xuyên khiên và kết liễu 12%. | Qua ví dụ số của hai pet. Test đổi mục tiêu giữa 3 dummy, bonus đã tiêu bởi Kiếm, Mark hết hạn và hai field thay nhau. |
| 6 · Mở đủ 11 pet | Kiểm tra 22 chiêu trên HUD desktop/mobile, Pets, trang bị, Practice, PvE, AI và replay. Đo cân bằng theo cùng seed. | Tất cả loài được mở đồng bộ giữa client và server. Không có ảnh lỗi, sai nguồn hiệu ứng, chênh lệch replay, cấp thưởng trùng hoặc thay đổi luật bàn ngọc ngoài dự kiến. |

Mỗi đợt thêm pet đều đi qua Practice trước, sau đó kiểm tra PvE như mốc 2. Chỉ bật loài mới trên tài khoản khi UI, API và replay cùng hỗ trợ. Không phát lại pet, không sửa lịch sử quay hay ghi buff tạm vào dữ liệu sở hữu.

### Kiểm thử và cân bằng trước phát hành

- **Core** chạy `npm run test -w @gemora/game-core`. Bổ sung test theo bảng từng pet và chuỗi tương tác. Dùng cùng seed, đội, build và lệnh để so state từng bước giữa chạy trực tiếp, mô phỏng tương ứng và phát lại. Xác nhận gọi AI nhiều lần không làm đổi trạng thái đầu vào.
- **Tích hợp** chạy `npm run build:ui`, `npm run build:server`, `npm run test:docs`, `npm run test:db` trên DB kiểm thử riêng và `npm run test:browser -w @gemora/game-client`. Kiểm tra chọn đội cùng hệ, thay thế khi gục, tắt Motion, Pause, thiết bị hẹp và hiển thị trạng thái dự bị.
- **Cân bằng** theo [phương pháp đối chứng](PET_SKILL_STATS_AND_DATABASE_PLAN.md), dùng màn 2/4/8/10, cấp 1/30/60, đồ trống hoặc cùng bộ +0/+6/+9 và mục tiêu trung tính bổ sung. Chạy tối thiểu 200 seed ghép cặp cho mỗi so sánh quyết định, mỗi lần thay một biến. Theo dõi tỷ lệ thắng, trung vị lượt, thua do hết 20 lượt, hồi và khiên hiệu dụng, lượt đạt 40 Mana, phản, Seed và số lần kết liễu có ích.
- **Mốc xem xét** nếu đội đầu game lệch hơn 5 điểm phần trăm tỷ lệ thắng hoặc kéo dài thêm trên 2 lượt trung vị, xem lại cơ chế gây chênh lệch trước khi sửa chỉ số. Nếu cả hai đội luôn thắng hoặc luôn thua, bổ sung trận có độ khó vừa sức. Kết quả mô phỏng sơ bộ ở đầu tài liệu. Cần playtest người chơi và các đội hình có độ khó vừa sức trước khi điều chỉnh hệ số.
