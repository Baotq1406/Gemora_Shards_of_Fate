# Kế hoạch chỉ số và hiệu ứng bộ trang bị Gemora

Bản đề xuất cân bằng PvE ngày 04/12/2026. Danh mục gồm 39 món đã có hình, chia thành 6 bộ 3★, 4 bộ 4★ và 3 bộ 5★. Người chơi có thể ghép đồ rời để lấy chỉ số, hoặc hoàn thành bộ để hỗ trợ cách điều khiển pet trên bàn Match-3.

## 1. Người chơi nhận được gì khi mặc đồ?

- Mỗi món cộng chỉ số ngay khi đeo. Ba ô trên mỗi pet vẫn là ô tự do. Cùng một pet cần đủ **Crest + Collar + Bracer của cùng bộ** mới kích hoạt hiệu ứng 4★ hoặc 5★. Hai mảnh, ba bản cùng mã, hoặc chia ba mảnh cho ba pet đều chỉ nhận chỉ số. Bộ 3★ chỉ cộng chỉ số ở cả ba mốc. Hình Sigil trên bảng sưu tập dùng để nhận diện bộ.
- Chọn **chỉ số cố định theo mã món** cho đợt đầu. Hai bản cùng mã và cùng cấp có giá trị như nhau. Cách này giúp người chơi đọc được kết quả trước khi đổi đồ hoặc đầu tư đá vào một bản.
- Giữ công thức Forge hiện tại cho cả ba loại mảnh. Mỗi chỉ số trên **từng món** bằng `round(chỉ số gốc × (1 + 0,1 × cấp nâng))`, tính bằng đơn vị nguyên của core. Mốc +3/+6/+9 lần lượt là ×1,3/×1,6/×1,9. Hệ số và thời gian hồi của hiệu ứng 3/3 cố định từ +0. Cấp đích N tốn N đá và thêm 1 Wild Drake Scale tại +3/+6/+9. Một món +9 tốn **45 đá + 3 vảy**, ba món tốn **135 đá + 9 vảy**. Forge trả 1/3/9 đá khi phân giải món 3★/4★/5★. Server cấp một vảy cho mỗi trận PvE thắng đã xác thực.
- Giữ nguyên hành vi của năm mã đã phát hành. Vital Seed cho 160 HP, Wind Feather cho 12 SPD và 3% Né, Fang Charm cho 20 ATK và 5% CR, Ruby Lens cho 25% CD, Prism Relic cho 20 ATK và 160 HP ở +0. Tiếp tục cho phép đeo bản trùng. Ba Fang Charm và ba Prism Relic là hai mốc cần đánh bại ở **đúng tình huống chuyên dụng**.

## 2. Bảng chỉ số cho từng món ở +0

ATK là công, HP là máu tối đa, SPD là tốc độ xét quyền đi đầu trong PvE. CR là tỷ lệ chí mạng, CD là sát thương chí mạng. Các số có dấu % trong bảng cộng theo **điểm phần trăm**. Ví dụ, +4% CR đưa tỷ lệ gốc từ 5% lên 9%. Trong dữ liệu, 1 điểm phần trăm = 100 bp. Ba cột cuối theo đúng tên mảnh trong bộ ảnh.

| Sao | Bộ | Lối chơi | Crest | Collar | Bracer |
| --- | --- | --- | --- | --- | --- |
| 3★ | Coppertrail | Công, dễ ghép lẻ | +10 ATK | +75 HP | +6 ATK, +1% CR |
| 3★ | Skyhide | Giành lượt đầu | +4 SPD | +65 HP | +5 ATK, +1% Né |
| 3★ | Budscout | Cân bằng ATK và HP | +6 ATK, +25 HP | +95 HP | +5 ATK, +45 HP |
| 3★ | Shellskip | Chống chịu, né | +45 HP, +1% Né | +95 HP | +25 HP, +3 SPD |
| 3★ | Cinderpatch | Đánh kiếm, chí mạng | +10 ATK | +40 HP, +1% CR | +8 ATK, +4% CD |
| 3★ | Cloudtuft | Tốc độ, né | +30 HP, +3 SPD | +80 HP | +3 SPD, +1% Né |
| 4★ | Tideguard | Ghép khiên | +8 ATK, +45 HP | +135 HP | +5 SPD, +1,5% Né |
| 4★ | Verdant Sentinel | Chặn đòn khi thấp máu | +8 ATK, +65 HP | +155 HP | +60 HP, +3 SPD |
| 4★ | Honeybloom | Hồi mục tiêu nguy cấp | +8 ATK, +45 HP | +125 HP | +65 HP, +4 SPD |
| 4★ | Frostfin | Ghép Mana và Kiếm | +15 ATK, +3% CR | +105 HP, +3 SPD | +14 ATK, +8% CD |
| 5★ | Prism Warden | Bảo vệ và tiếp Mana | +14 ATK, +90 HP | +205 HP, +4 SPD | +10 ATK, +110 HP |
| 5★ | Eclipse Regent | Dồn sát thương cuối trận | +18 ATK, +6% CR | +185 HP, +3 SPD | +17 ATK, +16% CD |
| 5★ | Sunforge Sovereign | Dùng chiêu rồi ghép Kiếm | +22 ATK, +4% CR | +8 ATK, +160 HP | +22 ATK, +12% CD |

Mã mới lấy từ tên bộ và mảnh, ví dụ `SUNFORGE_SOVEREIGN_CREST` ứng với `sunforge-sovereign-crest.webp`. Cách ghép này bao phủ cả 39 món. Cùng một loại mảnh có thể có chỉ số khác nhau giữa các bộ.

## 3. Bảy hiệu ứng khi mặc đủ bộ

Các hệ số dưới đây là giá trị thử đầu tiên. Mỗi hiệu ứng chỉ chạy cho pet đang đeo bộ. Hiệu ứng đồng đội ghi rõ người được nhận.

| Bộ | Khi nào kích hoạt | Hiệu ứng và giới hạn |
| --- | --- | --- |
| **Tideguard · 4★** | Người đeo thu ít nhất 3 đơn vị Khiên trong một nước ghép | Sau phần khiên của nước ghép, thêm khiên tạm bằng **3% HP tối đa của người đeo**. Một lần cho toàn bộ nước, kể cả cascade. Khiên còn dư hết ở cuối pha địch. |
| **Verdant Sentinel · 4★** | Người đeo còn **≤50% HP** ngay trước một đòn địch đánh trúng | Giảm **15%** sát thương của đòn đủ điều kiện đầu tiên mỗi pha địch, trước hấp thụ khiên. Đòn né tránh giữ lần bảo vệ cho đòn sau. Thích hợp khi pet phải đứng sân qua đòn nặng. |
| **Honeybloom · 4★** | Ngọc Hồi hoặc kỹ năng của người đeo thực hồi ít nhất 1 HP cho bất kỳ pet nào | Hồi thêm **4% HP tối đa của người nhận** cho pet còn sống có tỷ lệ HP thấp nhất sau lần hồi gốc, gồm cả người đeo. Tối đa một lần mỗi lượt của người đeo. Hồi cả đội tính một lần. Đây là hồi phụ và không kích lại hiệu ứng. |
| **Frostfin · 4★** | Cùng một nước ghép thu cả Kiếm và Mana, kể cả từ cascade hoặc Prism | Đòn Kiếm của nước đó được **+12%** sức đánh kiếm. Thu Mana khi thanh đã đầy vẫn là nước ghép hợp lệ. Người chơi có thể chủ động tìm nước hai màu. |
| **Prism Warden · 5★** | Người đeo tung chiêu thường thành công | Người đeo nhận khiên tạm bằng **6% HP tối đa**. Một đồng đội còn sống khác có ít Mana nhất nhận **6 Mana**, trần 100. Đi một mình vẫn nhận khiên. Kích hoạt ở lượt T thì sớm nhất dùng lại ở T+3. Phù hợp pet bảo kê luân phiên trong đội. |
| **Eclipse Regent · 5★** | Trước đòn gây sát thương, mục tiêu còn **≤40% HP** | Tăng **24%** sức mạnh của lần đánh đủ điều kiện đầu tiên mỗi lượt, áp dụng cho Kiếm, chiêu thường hoặc Ultimate. Với chiêu nhiều mục tiêu chỉ xét mục tiêu chính. Tiêu lần dùng kể cả khi khiên hấp thụ hết. Có giá trị nhất khi giữ chiêu lớn cho cuối trận boss. |
| **Sunforge Sovereign · 5★** | Người đeo tung chiêu thường thành công | Đòn Kiếm kế tiếp của chính pet được **+18%** sức đánh kiếm. Giữ đến hết lượt người chơi kế tiếp, tối đa một lần tích. Tung chiêu lại chỉ làm mới hạn. Ultimate không tích hoặc tiêu hiệu ứng. |

**Thứ tự giải quyết trong trận.** Gom toàn bộ ngọc sau cascade rồi xét điều kiện của nước ghép. Kiếm tính từ ATK × số đơn vị Kiếm / 3. Phần tăng riêng cho Kiếm của bộ cộng với buff Kiếm của Gem trước khi xét chí mạng, hệ, phòng thủ và khiên. Ví dụ Gem có Crystal Guard và Sunforge đánh với hệ số **1,53**. Eclipse nhân sức mạnh của đòn đủ điều kiện một lần. Làm tròn sát thương ở bước có sẵn trong core. Hồi và khiên dùng phần nguyên sau khi nhân với HP tối đa, giới hạn ở HP thiếu hoặc chỗ trống dưới trần khiên 30%. Bảo toàn lớp khiên bền của Gem. Cùng tỷ lệ HP hoặc cùng lượng Mana thì ưu tiên vị trí đội hình nhỏ hơn.

**Vòng đời.** Đổi pet giữ trạng thái theo người đeo, đồng hồ vẫn chạy theo lượt đội. Hiệu ứng làm mới ở trận mới. Pet bị hạ không thể kích hoạt hoặc nhận hồi. Tách nguồn phát giữa ngọc, kỹ năng và hiệu ứng bộ để tránh hồi dây chuyền. Hiệu ứng không cấp lượt, không tạo thêm ngọc và không thêm lần rút số ngẫu nhiên. Khi thiết kế kỹ năng cho bảy pet chưa mở chiến đấu, kiểm lại dấu ấn của Thornpaw, ngưỡng kết liễu của Duskfox và lượng Mana từ Glimwing. Bốn pet đã có luật chiến đấu là Gem, Emberhorn, Coralfin và Leafwing.

## 4. Kiểm tra cân bằng bước đầu

**Một đòn ghép 3 Kiếm ở cấp pet 30.** Gem đánh mục tiêu trung tính, DEF 0, còn đủ HP và chưa có khiên. Mỗi món đang đeo ở +9. Cột cuối là sát thương trung bình sau khi tính xác suất chí mạng và làm tròn từng kết quả, trước khi kích hoạt hiệu ứng bộ hoặc dùng Crystal Guard.

| Cấu hình | ATK | HP | SPD | Sát thương kỳ vọng |
| --- | ---: | ---: | ---: | ---: |
| Gem cơ bản | 202 | 1.580 | 100 | 207,05 |
| Cinderpatch 3★ | 236 | 1.656 | 100 | 245,31 |
| Frostfin 4★ | 258 | 1.780 | 106 | 275,98 |
| Prism Warden 5★ | 248 | 2.350 | 108 | 254,20 |
| Eclipse Regent 5★ | 268 | 1.932 | 106 | 303,26 |
| Sunforge Sovereign 5★ | 301 | 1.884 | 100 | 328,59 |
| Ba Prism Relic | 316 | 2.492 | 100 | 323,90 |
| Ba Fang Charm | 316 | 1.580 | 100 | 368,93 |

Đã duyệt **15.180 tổ hợp ba món**, cho phép trùng, trên 44 mã gồm 39 mới và 5 cũ. Ở cấp pet 30 và +9, sát thương kỳ vọng cao nhất khi chỉ lấy chỉ số là **376,08**, từ hai Sunforge Crest và một Sunforge Bracer. Chỉ số chuyên biệt cao nhất đạt 39,2% CR hoặc 17,1% Né ở các tổ hợp riêng. Ở cấp pet 60 và +9, tổ hợp đứng đầu sát thương đổi sang hai Eclipse Crest và một Sunforge Bracer. Đây là các đối chứng cần giữ khi tinh chỉnh tốc độ, chí mạng hoặc sức mạnh bộ. HP/ATK cộng thẳng của đồ có giá trị tương đối khác nhau theo cấp vì pet tự tăng 20 HP và 3 ATK mỗi cấp sau cấp 1.

**Thử trực tiếp hai màn PvE.** Dùng Gem cấp 1 đi một mình, đồ +0, 40 seed giống nhau cho mỗi cấu hình ở từng màn. Ba hiệu ứng tấn công được mô phỏng trên bản chạy thử của core. Bảng ghi số trận thắng và **trung vị lượt kết liễu trong các trận thắng**.

| Cấu hình | Màn 4 · Groveheart Stag | Màn 10 · Elderbloom |
| --- | --- | --- |
| Gem cơ bản | 39/40 · 9 lượt | 10/40 · 17 lượt |
| Cinderpatch 3★ | 39/40 · 8 lượt | 21/40 · 15 lượt |
| Frostfin 4★ đủ bộ | 40/40 · 5 lượt | 24/40 · 14 lượt |
| Eclipse Regent 5★ đủ bộ | 40/40 · 5 lượt | 28/40 · 14 lượt |
| Sunforge Sovereign 5★ đủ bộ | 40/40 · 6,5 lượt | 36/40 · 12 lượt |
| Ba Prism Relic | 40/40 · 7 lượt | 35/40 · 13 lượt |
| Ba Fang Charm | 40/40 · 6 lượt | 36/40 · 11 lượt |

Giữ nguyên chỉ số từng món rồi tắt riêng hiệu ứng ở màn 10 cho kết quả **Frostfin 22/40**, **Eclipse 26/40**, **Sunforge 34/40**. Mỗi hiệu ứng giúp thắng thêm hai trận trên mẫu này. Màn 4 có địch SPD 100. Frostfin và Eclipse đưa Gem lên 103 SPD nên đi trước, còn Sunforge có SPD 100 nên phải phân quyền đi đầu khi hòa. Ở màn 10 cả ba bộ đều chậm hơn boss SPD 118. Chênh lệch nhỏ trên 40 seed chưa đủ để chỉnh hệ số. Đặc biệt, thử nghiệm này dùng Ultimate ngay khi đủ Rage nên chưa đo hết lợi thế của Eclipse khi người chơi giữ chiêu kết liễu.

Thông số phép thử, dùng seed `(Math.imul(i + 1, 2654435761) + stage) >>> 0` với i từ 0 đến 39. Mỗi lượt tung Ultimate rồi chiêu thường nếu hợp lệ, sau đó chọn nước có tổng điểm cao nhất trên phần bàn nhìn thấy, gồm 5 điểm/đơn vị Kiếm, 3/Mana, 2/Rage, 0/Hồi và Khiên. Nếu hòa, lấy nước đầu tiên từ `legalMoves`. Bảng chưa đo đội ba pet, bốn hiệu ứng phòng thủ/hỗ trợ hay PvP.

**Các tình huống định lượng cho nhóm hỗ trợ trước khi chơi thử.**

| Tình huống | Kết quả cần thấy |
| --- | --- |
| Leafwing cấp 1, Tideguard +0, chưa có khiên, thu 3 Khiên | 1.380 HP tối đa. Nhận 124 khiên từ ngọc và 41 khiên từ bộ, tổng 165 trước pha địch. |
| Verdant Sentinel đúng 50% HP, nhận đòn trung tính 200, DEF 0, còn 40 khiên | Sát thương sau giảm là 170. Khiên chịu 40, pet mất 130 HP. Nếu bắt đầu trên 50% thì pet mất 160 HP. |
| Coralfin dùng Healing Wave khi hai đồng đội cùng thiếu máu. Sau hồi, mục tiêu yếu nhất có 1.000 HP tối đa và còn thiếu ≥40 HP | Mục tiêu đó nhận thêm 40 HP từ Honeybloom. Tổng lượng hồi phụ của lần tung chiêu là 40 HP. |
| Leafwing cấp 1, Prism Warden +0, tung chiêu ở lượt 2, còn đủ chỗ chứa khiên | 1.605 HP tối đa. Nhận thêm 96 khiên. Đồng đội có 37 Mana lên 43 và đủ dùng chiêu thường khi ra sân. Có thể kích lại từ lượt 5. |

## 5. Thứ tự triển khai và điều kiện phát hành

| Bước | Công việc | Tiêu chí nghiệm thu |
| --- | --- | --- |
| 1 · Danh mục và Forge | Ghi 13 bộ, 39 mảnh, sao, chỉ số và khóa hiệu ứng. Ưu tiên phương án B đã đề xuất trong kế hoạch inventory, với liên kết bộ/loại mảnh trên định nghĩa trang bị. Dùng cùng danh mục cho API, demo, biểu tượng, phân giải và banner. | 39/39 mã khớp hình, 3/3 đúng loại, năm mã cũ vẫn có đúng bonus và mức nâng. Đọc từng trường chỉ số khi tính nâng cấp để metadata bộ không đi vào phép nhân. Kiểm cả kho đầy và đổi đồ giữa hai pet. |
| 2 · Bộ xử lý trận | Xác định bộ lúc bắt đầu trận. Lưu bộ theo từng pet kèm phiên bản luật trong snapshot. Tách tính điều kiện, cấp khiên/hồi và thời điểm tiêu hiệu ứng trong game-core. UI và AI đọc cùng quy tắc. | Cùng seed, lệnh và phiên bản cho cùng kết quả trên client và server. Đổi đồ trong lúc chơi không sửa trận đã mở. Ticket cũ hoàn tất theo phiên bản cũ. Kiểm 0/3, 1/3, 2/3, 3/3, trùng loại, đổi pet, hồi tràn, khiên đầy, cascade, Prism và timeout. |
| 3 · Pets, Forge, Practice | Picker cho xem chênh lệch chỉ số và bộ nào sẽ bật/tắt **trước khi xác nhận**. Ghi rõ tác dụng và điều kiện trong thẻ 3/3. Forge hiển thị giá và chỉ số tại cấp kế. Practice cho thử bộ trên pet và ghi lượng thực nhận khi hiệu ứng chạy. | Chỉ số trong Bag/Pets/Forge khớp snapshot PvE. Practice hiện tại có bia bất tử và nhánh chí mạng/né riêng theo chế độ. Dùng PvE hoặc màn thử cho địch đánh trả để đo Né, khiên và ngưỡng HP kết liễu. |
| 4 · Vòng cân bằng | Chạy ít nhất **200 seed ghép cặp/màn/cấu hình** cho các trường hợp đại diện. Màn 2 thử hệ, màn 4 thử quyền đi đầu, màn 8 thử đòn nặng, màn 10 thử boss khiên. Thử cả bốn pet ở cấp 1/30/60, đồ +0/+3/+6/+9, đội một và ba pet. Thêm boss đủ HP cho nhóm cấp cao và chính sách giữ Ultimate cho Eclipse. | Đo tỷ lệ thắng, lượt thắng, sát thương hữu ích, HP thực hồi, khiên thực hấp thụ, số lần kích và Mana thực dùng. Báo chênh lệch trên cùng seed kèm khoảng tin cậy 95%. Nếu chưa tách được khỏi nhiễu thì tăng số seed. |
| 5 · Mở pool | Thử các bộ qua danh mục test trước. Khi số liệu đạt mục tiêu mới đưa bộ vào phiên bản banner có danh sách thưởng hiển thị rõ. | Nếu chia đều 0,6% cơ bản cho 9 mảnh 5★ thì một mảnh chỉ còn khoảng **0,067% mỗi lượt quay thường**, chưa tính bảo hiểm hoặc đồ cũ. Ưu tiên giới thiệu từng bộ theo đợt. Xác nhận cách người chơi thu đủ ba mảnh trước khi mở thưởng thật. Mốc 80 hiện bảo đảm rồng 5★. |

**Mục tiêu để quyết định chỉnh số.** Trong tình huống đúng vai trò, thử nhắm mức tăng 3–10% ở chỉ số đóng góp chính cho hiệu ứng 4★ và 5–15% cho hiệu ứng 5★ khi bật/tắt hiệu ứng trên **cùng bộ đồ**. Với hồi và khiên, chỉ tính lượng phục hồi hoặc chặn được thực tế. Với Prism Warden, ghi riêng số lần lượng Mana thêm giúp đồng đội tung chiêu sớm. So cả phương án ba đồ rời và bộ chéo vai trò. Rà lại nếu một bộ dẫn hơn 10 điểm phần trăm tỷ lệ thắng so với lựa chọn cùng vai trò trên phần lớn màn, hoặc nếu bộ chuyên dụng không tạo được lợi thế ở chính tình huống thiết kế cho nó. Chỉnh một biến mỗi vòng, ưu tiên hệ số hoặc điều kiện kích trước khi thay chỉ số đồ đã phát hành.

**Quyết định trước khi viết gameplay.** Hướng khuyến nghị là chuyên vai trò, để 4★ đúng tình huống có thể hơn 5★ trái vai trò. Hướng ưu tiên độ hiếm sẽ giúp người chơi nhận ra nâng cấp nhanh hơn, nhưng cần tăng khoảng cách sức mạnh và kiểm lại độ khó PvE theo khả năng sưu tập. Kế hoạch này dùng hướng chuyên vai trò để thử số. Migration, bộ xử lý hiệu ứng và phát hành banner thuộc bước triển khai sau khi chốt.

### Tài liệu và mã đối chiếu

- [Bảng hình 13 bộ](../previews/dragon-equipment-collection.png) · [Kế hoạch kỹ năng và dữ liệu bộ](PET_SKILLS_AND_INVENTORY_PLAN.md) · [Kế hoạch inventory](../backend/INVENTORY_BACKEND_PLAN.md)
- [Chỉ số và cường hóa](../../packages/game-core/src/pets/stats.ts) · [Tăng cấp pet](../../packages/game-core/src/pets/growth.ts) · [Chi phí Forge và tỷ lệ Shrine](../../packages/game-core/src/economy.ts)
- [Luật trận](../../packages/game-core/src/battle/battle.ts) · [Màn PvE](../../packages/game-core/src/campaign/campaign.ts) · [Chốt trang bị vào trận](../../apps/game-server/src/players/equipment.ts)

## 6. Kết quả triển khai

Migration đăng ký 13 bộ và 39 món. Pets hiển thị số loại mảnh đang đeo và cho xem bộ nào sẽ bật hoặc tắt khi đổi đồ. Bag và Forge đọc chỉ số cường hóa theo từng món. Server lưu hiệu ứng của từng pet vào snapshot PvE phiên bản 2 và vẫn xác thực được ticket phiên bản 1. Practice cho mượn bộ +0 theo từng pet. Bật **Sparring targets can attack and be defeated** để thử các ngưỡng HP của Verdant Sentinel và Eclipse Regent.

Trong bản dev, mở `/?preview=home&gearSet=SUNFORGE_SOVEREIGN` để thêm một bộ mẫu vào Bag demo khi còn đủ chỗ. Thay mã bộ trên URL để thử bộ khác. Mỗi bộ được cấp một lần trong phiên demo. Trang bị này dùng được trong Pets, Forge và bản demo Whispering Woods.

**Mô phỏng vòng triển khai.** Chạy `node scripts/check-equipment-balance.mjs` tại gốc repo. Mỗi dòng gồm 200 bàn ghép cặp khi bật/tắt hiệu ứng, với cùng chỉ số trang bị ở hai lượt chạy. Các trận dành cho pet cấp 30/60 dùng HP và ATK địch tăng theo hệ số ghi trong công cụ. Chỉ số hồi, khiên và sát thương là trung bình trên toàn bộ trận. Lượt thắng là trung vị của các trận thắng.

| Bộ · PvE | Cấp pet · đồ | Tỷ lệ thắng tắt → bật | Tác động ghi nhận |
| --- | --- | ---: | --- |
| Frostfin · màn 4 | 1 · +0 | 100% → 100% | Thêm 38 HP sát thương hiệu dụng/trận. Màn này đã chạm trần tỷ lệ thắng ở cả hai cấu hình. |
| Sunforge Sovereign · màn 10 | 1 · +0 | 95,5% → 96% | Trung vị từ 11 xuống 10 lượt. Chênh lệch thắng +0,5 điểm phần trăm, khoảng 95% từ −2,1 đến +3,1. |
| Eclipse Regent · màn 10 | 30 · +6 | 90,5% → 92,5% | Thêm 106 HP sát thương hiệu dụng/trận. Chênh lệch thắng +2 điểm phần trăm, khoảng 95% từ +0,1 đến +3,9. |
| Tideguard · màn 8 | 30 · +3 | 3,5% → 3% | Tổng sát thương bị khiên của đội hấp thụ tăng từ 1.565 lên 1.664/trận. |
| Verdant Sentinel · màn 8 | 60 · +9 | 1,5% → 1,5% | Ngăn khoảng 24 HP sát thương thực mất/trận trong đội hình thử. |
| Honeybloom · màn 2 | 1 · +0 | 96,5% → 96,5% | Hiệu ứng hồi trực tiếp khoảng 20 HP/trận. Tổng lượng hồi hữu ích của đội tăng từ 453 lên 458 HP. |
| Prism Warden · màn 10 | 60 · +9 | 1,5% → 1,5% | Cấp khoảng 22 Mana/trận. Ghi nhận 18 lần đồng đội tung chiêu khi chỉ đủ Mana nhờ bộ trong 200 trận. Tổng khiên hấp thụ tăng từ 1.469 lên 1.741/trận. |

Các kịch bản phòng thủ ở cấp cao có tỷ lệ thắng sát đáy. Cần thêm đội hình biết luân phiên chủ động để kiểm tra lợi ích theo vai trò và xác nhận đường sưu tập đủ ba mảnh. Các bộ hiện mở để thử trong Practice và demo. Banner công khai vẫn dùng danh sách thưởng hiện tại theo điều kiện phát hành ở bước 5.
