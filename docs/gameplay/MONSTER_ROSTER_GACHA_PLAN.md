# Roster 10 quái và triệu hồi 3–5 sao — kế hoạch v1

Ngày: 17/11/2026. Trạng thái: **đề xuất thiết kế theo yêu cầu mới, chưa triển khai roster/gacha**.

**Cập nhật 19/11/2026.** Đọc các mục về quà đầu game theo [kế hoạch Gem khởi đầu và luật tương khắc](STARTER_AND_ELEMENT_RULES.md). Người chơi nhận Gem hệ Thường khi tạo hồ sơ. Danh sách triệu hồi bên dưới vẫn gồm 10 loài.

Kế thừa bàn chức năng trong [BOARD_ASSETS.md](../art/BOARD_ASSETS.md). Đây là thay đổi
phạm vi so với PRD/GDD cũ vốn đặt gacha ở Future. Không coi bản luyện tập hiện có
là hệ thống sở hữu quái hoặc triệu hồi đã hoàn thành.

Ảnh UI board đã lưu: [board-desktop-v2.png](https://chatgpt.com/library?file_id=libfile_7bcb24ab436481919eabe4a91f08d6df&account_id=personal).
Ảnh thể hiện UI hiện tại với ba hero mẫu, chưa phải mockup roster 10 quái.

## 1. Quy mô khởi đầu

- **10 quái có thể sở hữu:** 4 loại 3★, 4 loại 4★, 2 loại 5★.
- **5 hệ, mỗi hệ 2 quái:** Fire, Water, Nature, Light, Dark.
- **Đội 3 quái**, chỉ một quái nhận tác dụng của lượt ghép. Số 10 là số loài trong bộ sưu tập, không phải 10 địch cùng lúc.
- Trận thường đề xuất 2–3 địch mỗi wave; màn khó tối đa 4. Nếu cần trận có 10 địch, chia 3+3+4 qua ba wave.
- Giữ Emberhorn, Coralfin, Leafwing làm starter 3★. Gemling tiếp tục là linh vật/địch luyện tập, không tính vào pool triệu hồi 10 loài.
- Sao là **độ hiếm gốc cố định**, tách khỏi level và cấp kỹ năng; chưa thêm cơ chế nâng quái 3★ thành 5★.
- Mỗi quái có **1 kỹ năng chủ động + 1 nội tại**. Đòn đánh bằng quân kiếm là hành động chung, không cần thêm skill basic riêng.

10 quái tạo 120 tổ hợp đội ba loài khác nhau (chưa tính thứ tự). Đây là số lựa
chọn lý thuyết, không phải cam kết có 120 đội cân bằng. Bốn vai trò nền đều có
ở 3★; quái hiếm mở cách phối hợp mới, không giữ độc quyền hồi máu/giáp/mana.

## 2. Roster và skill ngắn

Các hệ số dưới đây là số khởi điểm để playtest, không phải cân bằng cuối.
Tất cả sát thương kỹ năng qua DEF như kiếm; Nộ chỉ cường hóa kiếm.

| ID / tên | Sao / hệ | Hình dáng và vai trò | Chủ động | Nội tại |
| --- | --- | --- | --- | --- |
| `emberhorn` — Emberhorn / Long Hỏa | 3★ · Fire | Rồng cam, sừng ruby; đánh đơn mục tiêu. Giữ art hiện có | **Hỏa tức**, 40 mana: đánh địch focus 180% ATK | **Nanh lửa:** hiệu ứng kiếm đầu tiên do mình thực hiện trong lượt +10% damage |
| `coralfin` — Coralfin / Long San Hô | 3★ · Water | Rồng xanh, tai vây san hô; hồi phục. Giữ art hiện có | **Sóng hồi phục**, 40 mana: hồi 12% MaxHP cho mỗi đồng minh sống | **Giọt lành:** lần đầu tự nhận HP từ quân tim trong lượt, hồi thêm 2% MaxHP |
| `leafwing` — Leafwing / Long Lá | 3★ · Nature | Rồng lá xanh, sừng cành; bảo vệ đội. Giữ art hiện có | **Tán lá bảo vệ**, 40 mana: mỗi đồng minh sống nhận giáp 12% MaxHP | **Vảy lá:** lần đầu nhận thêm giáp trong lượt, cộng thêm 3% MaxHP giáp; vẫn chịu cap |
| `glimwing` — Glimwing / Cú Đom Đóm | 3★ · Light | Cú nhỏ tròn, cánh ngắn phát sáng; tiếp mana | **Chia sáng**, 40 mana: nạp 12 mana cho mỗi đồng minh sống khác, không nạp cho bản thân | **Tích điện:** lần đầu tự thu quân sét trong lượt, nhận thêm 3 mana |
| `ashclaw` — Ashclaw / Lân Than | 4★ · Fire | Lân bốn chân chắc, bờm than cam; đánh diện rộng, xây Nộ | **Hỏa chấn**, 50 mana: gây 75% ATK lên mỗi địch sống, cộng 12 Nộ cho đội | **Máu nóng:** lần đầu tự thu quân Nộ trong lượt, cộng thêm 6 Nộ |
| `frostshell` — Frostshell / Quy Băng | 4★ · Water | Rùa thấp rộng, mai tinh thể băng; tank nhận đòn | **Thành băng**, 40 mana: tự nhận giáp 18% MaxHP và Khiêu khích đến hết pha địch kế tiếp | **Mai tích lực:** lần đầu giáp của mình chặn damage trong mỗi pha địch, nhận 6 mana |
| `thornpaw` — Thornpaw / Nhím Gai | 4★ · Nature | Nhím mập, gai lá và nụ hoa; mở sơ hở, hỗ trợ combo | **Gai đánh dấu**, 40 mana: đánh 120% ATK và đặt Nhược điểm lên địch focus; đòn kiếm kế tiếp vào địch này +25% | **Kết tinh:** lần đầu tạo Charge/Burst/Prism khi mình là quái được chọn trong lượt, nhận 6 mana |
| `duskfox` — Duskfox / Hồ Chạng Vạng | 4★ · Dark | Cáo thon, tai dài, đuôi khói tím; kết liễu | **Ảnh trảo**, 50 mana: đánh 210% ATK; tăng thành 250% nếu địch dưới 40% HP trước đòn | **Săn đuổi:** lần đầu kiếm hoặc kỹ năng của mình hạ địch trong lượt, nhận 8 mana |
| `auralis` — Auralis / Long Cực Quang | 5★ · Light | Rồng đứng thanh, đôi cánh cực quang lớn; cứu nguy cho đội | **Bình minh**, 60 mana: hồi 8% MaxHP và tạo giáp 10% MaxHP cho mỗi đồng minh sống | **Ánh hộ mệnh:** một lần/trận, đồng minh sống đầu tiên bị địch đánh từ trên 30% xuống ≤30% HP nhận giáp 12% MaxHP |
| `noctyra` — Noctyra / Dạ Dực | 5★ · Dark | Long dơi tím, cánh hình lưỡi liềm; điều khiển special | **Khắc ấn**, 60 mana: chọn một quân thường, biến thành Charge ngang hoặc dọc, giữ chức năng gốc; không tự kích hoạt | **Dư âm:** lần đầu kích hoạt Charge/Burst khi mình được chọn trong lượt, nhận 6 mana |

## 3. Liên hệ với bàn cờ và thời điểm xử lý

- Kiếm vẫn dùng ATK quái được chọn; tim/giáp/mana đi tới quái đó; Nộ thuộc đội.
- Nội tại liên quan đến thu quân chỉ kích hoạt khi **chủ sở hữu được chọn**. Không cộng tất cả nội tại của cả đội vào mọi match.
- Nội tại phản ứng với HP/giáp (Leafwing, Frostshell, Auralis) theo người nhận effect; không yêu cầu người đó là actor của lượt ghép.
- Kỹ năng dùng trước swap, tối đa một lần/quái/lượt. Có đủ mana vẫn không dùng lại trong cùng lượt. Mana tối đa 100.
- Không đổi màu quân theo hệ quái. Sét luôn là mana; Light/Dark vẫn dùng được kiếm, tim, giáp bình thường.
- Giữ cap giáp 30% MaxHP và hết hạn sau pha địch. Hiệu ứng cộng giáp của nội tại không tự gọi lại chính nội tại đó.
- Buff damage áp trước DEF. Ví dụ Nộ ×1.5 và Nhược điểm ×1.25 có thể cùng áp cho một đòn kiếm; nội tại Emberhorn ×1.1 nếu đủ điều kiện. Cần kiểm mức burst này khi cân bằng.
- Nhược điểm không cộng tầng, mỗi địch tối đa một dấu; làm mới thời hạn nếu đặt lại. Chỉ buff một hiệu ứng kiếm tiếp theo vào đúng địch; hết hạn cuối pha địch sau lượt swap kế tiếp nếu chưa tiêu.
- Khiêu khích ưu tiên mục tiêu Frostshell trong pha địch, kể cả người chơi chọn hero khác để ghép. Nếu Frostshell bị hạ giữa pha thì đòn còn lại trở về actor sống; không bảo vệ khỏi đòn diện rộng.
- Hộ mệnh xét sau khi đòn địch đã trừ HP, chỉ áp cho người còn sống, không hồi sinh. Nếu nhiều người đạt điều kiện cùng lúc, ưu tiên slot thấp nhất. Giáp vừa tạo bảo vệ các đòn địch tiếp theo trong pha đó.
- Khắc ấn chọn ô thường và trục trước khi trừ mana; hủy chọn không mất mana. Không áp lên Charge/Burst/Prism, không đổi loại quân, không tạo match mới chỉ bởi dùng skill.
- Charge/Burst/Prism thu quân đúng chức năng như hiện tại; không đổi mọi ô bị xóa thành damage. Không thêm lượt miễn phí.
- Toàn đội không dùng hai bản cùng loài; tránh stack nội tại và giảm độ phức tạp gacha/balance.

Ba skill starter giữ đúng tác dụng active hiện tại. Nội tại, Khiêu khích,
Nhược điểm, thao tác chọn special và dữ liệu roster là phần bổ sung cần code.
Khắc chế hệ đang chưa có trong bản luyện tập; tách khỏi đợt skill/gacha đầu để
không đổi nhiều nguồn sát thương đồng thời. Không khóa màn theo hệ chưa sở hữu.

## 4. Đội hình để thử

| Đội | Ý đồ |
| --- | --- |
| Emberhorn + Coralfin + Leafwing | Starter miễn phí, học kiếm/tim/giáp; phải đủ đi campaign đầu |
| Ashclaw + Glimwing + Frostshell | Nạp mana, xây Nộ, tank nhận đòn trong khi chọn damage dealer ghép kiếm |
| Thornpaw + Duskfox + Coralfin | Đặt Nhược điểm, tập trung kiếm và kết liễu đúng mục tiêu |
| Noctyra + Glimwing + Leafwing | Chuẩn bị Charge rồi tự tạo match để thu nhiều tài nguyên |
| Emberhorn + Auralis + Frostshell | Chống chuỗi đòn mạnh, đổi người nhận tác dụng giữa phòng thủ và tấn công |

5★ không phải điều kiện thắng; Auralis thiên về phòng ngự, Noctyra cần bố trí
bàn. Không tăng đồng loạt HP/ATK gấp đôi chỉ vì khác độ hiếm.

## 5. Gacha gọn cho pool 10 loài

Đề xuất một banner thường, vé kiếm được trong game ở giai đoạn đầu. Chưa thêm
banner giới hạn, vũ khí, rate-up, hệ 50/50 hoặc mua bằng tiền thật.

| Hạng | Số loài | Tỷ lệ cơ bản trên lượt thường | Tỷ lệ mỗi loài trên lượt thường |
| --- | --- | --- | --- |
| 3★ | 4 | 70% | 17.5% |
| 4★ | 4 | 27% | 6.75% |
| 5★ | 2 | 3% | 1.5% |

Đây là tỷ lệ đề xuất, chưa triển khai. Tỷ lệ thực tế dài hạn có bảo đảm sẽ khác
tỷ lệ cơ bản; UI phải giải thích cả hai cơ chế, không gọi 3% là tỷ lệ tổng sau pity.

Quy tắc bảo đảm đề xuất:

1. Sau 9 lượt liên tiếp không có 4★ trở lên, lượt kế tiếp chọn giữa 4★/5★ với tỷ lệ 90%/10%.
2. Sau 49 lượt liên tiếp không có 5★, lượt kế tiếp chắc chắn 5★; ưu tiên quy tắc này khi hai mốc trùng nhau.
3. 5★ reset cả hai bộ đếm. 4★ reset bộ đếm 4★+, đồng thời tăng bộ đếm không có 5★. 3★ tăng cả hai.
4. Chọn đều giữa các loài trong hạng vừa quay. Nút x10 là 10 lượt xử lý tuần tự bằng cùng quy tắc, không có xác suất riêng.
5. Bộ đếm được lưu ở server theo người chơi/banner pool, không reset khi đăng xuất.
6. Quái mới mở quyền sở hữu; bản trùng đổi thành Mảnh ký ức. Không đặt skill chủ động/nội tại sau điều kiện sở hữu bản trùng.
7. Cho dùng Mảnh ký ức đổi quái tự chọn để pool nhỏ vẫn có hướng tiến bộ. Số mảnh theo sao và giá đổi phải chốt cùng lượng vé miễn phí, chưa khóa số khi chưa có economy/playtest.
8. Ba starter được cấp miễn phí. Một mốc campaign cho chọn một quái 4★ để người chơi tiếp cận Dark hoặc vai trò còn thiếu mà không phụ thuộc may mắn.

Các mốc 10/50 là điểm xuất phát cho demo, cần thử độ nhanh hoàn thành collection
10 loài trước khi chốt. Không dùng lặp bản trùng để nhân bản cùng loài trong đội.

## 6. Asset và UI cần làm tiếp

**Art nhân vật:** tận dụng 3 master starter; tạo 7 quái mới, không chỉ đổi màu.
Đợt đầu mỗi loài có một full-body chuẩn, portrait lấy từ cùng master, một ảnh
card dùng lại art và khung độ hiếm. Tổng 10 full-body, 10 portrait, 10 icon active,
10 icon passive; các biến thể runtime chỉ xuất khi có nhu cầu kích thước thật.

Giữ nét viền nâu ấm, đầu lớn/thân nhỏ, mặt cắt tinh thể đơn giản. Khác biệt
silhouette gồm rồng, cú, lân, rùa, nhím, cáo, rồng có cánh lớn và long dơi.
Sao nằm ở khung/card, không vẽ vào cơ thể để asset còn dùng làm enemy.

**Animation:** dùng chung idle/bob, hit flash, shake và dissolve trước; ưu tiên
3 starter + 2 quái 5★ có idle riêng sau. VFX ghép dùng icon hiện có; tạo bộ chung
cho chém, hồi máu, giáp, mana, Nộ, dấu Nhược điểm và Khiêu khích.

**UI:** bộ sưu tập 10 slot có lọc sao/vai trò, trang chi tiết 2 skill, đội 3 slot,
màn triệu hồi x1/x10, trang tỷ lệ/bảo đảm, kết quả NEW hoặc số mảnh bản trùng.
Battle HUD chỉ hiển thị đội được chọn, không thêm 10 portrait cạnh board. Enemy
HUD cần quái còn lại và wave hiện tại nếu bổ sung trận nhiều wave.

Tất cả master giữ trong `assets/source/`; raster runtime WebP, icon SVG; xuất theo
AGENTS.md. Không tạo animation atlas cho đủ 10 loài trước khi thử độ rõ ở mobile.

## 7. Thứ tự triển khai đề xuất

1. **Định nghĩa roster:** dữ liệu 10 loài, sao/hệ/vai trò, skill descriptions; tách stat/cost/skill khỏi hard-code ba hero trong practice. Chốt budget HP/ATK theo vai trò.
2. **Skill engine:** thêm passive events có giới hạn mỗi lượt/trận, Khiêu khích, Nhược điểm, chọn ô/trục Charge. Giữ reducer deterministic và các luật cũ đã test.
3. **Roster preview:** có thể chọn bất kỳ bộ ba trong 10 để playtest; dùng placeholder rõ tên trước khi đủ art, không nhầm preview với sở hữu tài khoản.
4. **Art và UI:** lần lượt Glimwing/Frostshell/Duskfox để thử silhouette khác rồng; tiếp Ashclaw/Thornpaw; cuối Auralis/Noctyra. Cập nhật portrait/card, kiểm 360–390 px.
5. **Sở hữu và gacha server:** bảng catalog versioned, PlayerMonster, ticket balance, pity state, summon history, duplicate fragments. Roll server bằng RNG phù hợp; client chỉ phát animation từ kết quả đã lưu.
6. **Transaction:** trừ vé, roll, cập nhật pity, cấp quái/mảnh và ghi history trong cùng transaction; idempotency key chống retry trừ vé hai lần, khóa/cập nhật đồng thời chống double-spend.
7. **Chơi thử/cân bằng:** starter thắng nội dung đầu, quái 5★ có điều kiện sử dụng, kiểm tỷ lệ hoàn thành collection và lượng bản trùng; sau đó mới chốt vé/mảnh/giá đổi.

Đợt này chỉ lập kế hoạch; chưa sửa pool, xác suất, skill gameplay hoặc database.

## 8. Tiêu chí nghiệm thu cho đợt code sau

- Đủ 10 loài đúng phân bố sao và hai loài mỗi hệ; hiển thị vai trò/skill rõ trên mobile.
- Mỗi passive chỉ chạy đúng chủ thể, thời điểm và giới hạn; không đệ quy tự kích hoạt, không hồi mana vô hạn.
- Giáp/HP/mana/Nộ không vượt cap; skill chỉ trừ mana sau khi có target hợp lệ.
- Kiếm và special vẫn giữ công dụng; selected actor không thay đổi giữa cascade; Khiêu khích chỉ đổi mục tiêu địch.
- Dead hero không nhận hồi sinh ngầm; terminal state dừng effect gameplay.
- Seed/input replay trận cho cùng kết quả; không dùng RNG trận để quyết định gacha.
- Test mốc pity 9→10 và 49→50, mốc trùng ưu tiên 5★, reset, single/x10 tương đương, bản trùng, thiếu vé, retry và hai request đồng thời.
- UI hiển thị tỷ lệ cơ bản và bảo đảm chính xác; kết quả summon và số vé luôn khớp ledger server.
- Prototype chơi được bằng starter; không bắt buộc quái 5★ hoặc bản trùng để mở skill cốt lõi.
