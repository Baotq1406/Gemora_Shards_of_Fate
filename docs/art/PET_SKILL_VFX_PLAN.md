# Kế hoạch vẽ lại hiệu ứng chiến đấu cho 11 pet Gemora

Ngày 10/12/2026 · Phạm vi gồm 11 Skill và 11 Ultimate của pet trong Practice và PvE. Đợt này tập trung vào hình xuất hiện **trên sân lúc ra chiêu, lúc trúng và trong thời gian trạng thái còn hiệu lực**.

## Bản triển khai

Bộ 25 hình chiến đấu có 22 hình chính cho từng chiêu và 3 hình dùng thêm cho khiên từ ngọc, dấu Seed và tia chạm. Bản gốc minh họa được lưu ở `assets/source/skills/pet-skill-effects-original.png`. Bản lưới 5 × 5 đã can alpha nằm ở `assets/source/runtime/art/skills/pet-skill-effects.png` và xuất ra `art/skills/pet-skill-effects.webp` qua manifest của dự án.

| Bản ảnh | Kích thước | Dung lượng |
| --- | ---: | ---: |
| Master PNG đã can lưới | 960 × 960 | 821.336 byte |
| WebP trong game | 960 × 960 | 222.004 byte |
| RGBA cơ sở sau giải mã | 960 × 960 | 3.686.400 byte / 3,52 MiB |

WebP giảm 599.332 byte (73,0%) so với PNG đã can cùng kích thước. Bộ hiệu ứng này thay thế các hình CSS nên bổ sung 222.004 byte ảnh tải vào client. Phần mỹ thuật hiện dùng cùng atlas cho niệm, đường bay, chạm và trạng thái, với các mảnh khiên vỡ tách từ hình gốc khi phát. [Ánh xạ hình](../../apps/game-client/src/battle/effects/skill-vfx.ts) · [Kiểm tra trên trình duyệt](../../apps/game-client/test/skill-art.spec.mjs)

Ảnh chụp từ trận Practice và bản chơi thử PvE. [Khiên hình thành](../previews/companion-animation/leaf-ward-impact-desktop.png) · [Practice desktop](../previews/companion-animation/leaf-ward-desktop.png) · [Practice 390 px](../previews/companion-animation/leaf-ward-mobile.png) · [Khiên vừa vỡ ở 390 px](../previews/companion-animation/leaf-ward-break-mobile.png) · [Mossy Clearing PvE](../previews/companion-animation/leaf-ward-woods.png)

## Vì sao khiên của Leafwing giống vòng va chạm

HUD hiện bật `data-spell-shield` khi tổng `hero.guard > 0`. CSS vẽ một đường xanh nhạt 2 px, bo 45%, cách mép khung pet 10%. Vì đường viền bám hình chữ nhật của sprite, người chơi thấy một vòng đều quanh khoảng trống giữa sừng và đuôi. Khi Leafwing đứng trên sân, vòng đó có thể đến từ ngọc Guard hoặc pet khác. Ảnh chụp riêng lẻ chưa đủ để biết nguồn khiên. [HUD](../../apps/game-client/src/battle/ui/practice-ui.ts) · [CSS của khiên](../../apps/game-client/src/battle/effects/skill-art.css)

Lúc tung chiêu, client đã biết loài, mục tiêu và loại chiêu. Tuy nhiên, phần niệm, đường bay và điểm chạm chủ yếu dùng hình CSS theo loài. Tại điểm chạm, client còn đặt icon vuông của nút chiêu vào giữa hiệu ứng. Đã có 22 icon chibi, 8 atlas động tác cho 4 pet đầu và 14 tư thế cho 7 pet Shrine. Các hình này là mẫu để khớp nét vẽ, hướng nhìn và điểm phát chiêu. [Bộ phát hiệu ứng](../../apps/game-client/src/battle/effects/battle-motion.ts) · [Tư thế và icon](../../apps/game-client/src/battle/effects/skill-art.ts) · [Bàn giao mỹ thuật hiện tại](PET_SKILL_ASSET_PLAN.md)

## Hướng mỹ thuật đề xuất

| Phương án | Điểm mạnh | Đánh đổi |
| --- | --- | --- |
| **Sprite vẽ tay theo vật liệu, ghép chuyển động bằng bộ phát hiện tại** | Dùng cùng phiến lá cho lúc dựng, giữ và vỡ khiên. Đặt được mảnh trước/sau pet và co theo kích thước sân. | Cần can điểm neo và thứ tự lớp vẽ cho từng tư thế. |
| Atlas vẽ từng khung cho cả 22 chiêu | Diễn tốt những khối biến dạng như lửa cuộn, nước vỡ và cánh bung. | Nhiều frame cần duyệt lại khi sửa chuyển động. Các hiệu ứng bám nhiều kích cỡ pet vẫn cần tách lớp. |

**Chọn hướng đầu cho mẫu Leafwing.** Dành dải frame ngắn cho chuyển động có đổi hình thật, như ngọn lửa cuộn hoặc nụ gai nổ. Vật liệu dùng mảng màu lớn, mép bo, nét viền mang màu sẫm của vật liệu và một hướng sáng khớp với pet. Mỗi chiêu có một hình chính đọc được ở kích thước điện thoại. Để khoảng trống ở mặt và chân pet, đặt số khiên/hồi máu ở phía trên hình chính và giữ ô ngọc dễ đọc trong lúc ra chiêu.

## Mẫu duyệt đầu tiên · Leafwing

| Khoảnh khắc | Leaf Ward | Verdant Aegis |
| --- | --- | --- |
| Ra chiêu | Nụ ở gốc sừng mở, ba lá bầu xoay nghiêng về phía pet nhận. | Hai nhánh uốn từ hai phía sau vai, lá non mở thành mái tán. |
| Khiên hình thành | Ba phiến lá chồng như vảy, gân vàng hướng vào điểm bắt sáng phía trước ngực. Mép trước che nhẹ sườn, chừa mắt và mõm. | Tán lá phía sau tạo chiều sâu. Hai lá lớn ở tiền cảnh khép một nhịp, một nụ hồng ở đỉnh nối hình với thiết kế của Leafwing. |
| Khiên còn hiệu lực | Sau nhịp dựng, thu về cụm lá thấp ở sườn pet đang được bảo vệ. Ô dự bị có dấu lá nhỏ. | Mái tán chỉ xuất hiện trong nhịp cấp khiên. Sau đó dùng cùng cụm lá duy trì với Leaf Ward vì cả hai làm mới cùng một lớp. |
| Hấp thụ và tan | Phiến lá bị chạm nẩy vào trong, gân lóe ngắn. Khi hết lớp, lá tách và rơi xuống hai phía. | Dùng chung bộ trúng/vỡ. Khi làm mới lớp đang còn, gân sáng theo một lượt. |

**Danh sách giao vẽ cho mẫu:** phiến lá nhìn trước, nhánh lá nhìn sau, cụm lá duy trì, cụm cành tạo mái tán, nét lóe chạy theo gân, cụm mảnh lá vỡ và dấu lá dùng trên ô dự bị. Bản duyệt đặt trực tiếp lên nền Training Grounds ở ba thời điểm **vừa dựng – đang giữ – vừa vỡ**. Dùng cả Leafwing và Emberhorn làm người nhận để kiểm tra điểm neo khi đổi dáng pet. Bổ sung một ảnh cùng bố cục ở nền rừng PvE.

**Khi có nhiều nguồn khiên.** Chọn một hình duy trì lớn trên thân theo lớp bền đầu tiên còn điểm trong danh sách tiêu hao. Các lớp còn lại có dấu nhỏ ở HUD. Khi chỉ có Guard từ ngọc, dùng một phiến chắn màu đồng ngọc với huy hiệu Guard. Dùng snapshot trước/sau để xác định lớp nào thực sự hao hoặc biến mất khi trúng đòn. Khi chỉ hao khiên tạm, chớp phiến Guard ngay cả khi pet còn khiên lá. Khi đổi pet, dựng lại dấu trên pet mới từ trạng thái của chính nó. Giáp dung nham của Ashclaw có thể cùng tồn tại với khiên, nên đặt ở vai và để mảng chắn ở sườn. [Quy tắc khiên và thứ tự tiêu hao](../../packages/game-core/src/combat/status-effects.ts)

## Danh mục giao vẽ · 22 chiêu

Mỗi ô mô tả những hình cần có và nơi chúng xuất hiện. Có thể dùng lại các mảnh trong cùng một hàng cho Skill và Ultimate. Tên chiêu, mục tiêu và thứ tự tác dụng lấy từ [danh mục đang chạy](../../packages/game-core/src/pets/skill-design.ts), [bộ thực thi chiêu](../../packages/game-core/src/battle/skill-executor.ts) và [xử lý đòn trúng](../../packages/game-core/src/combat/hits.ts).

| Pet | Skill · hình chính và điểm chạm | Ultimate · hình chính và điểm chạm |
| --- | --- | --- |
| Leafwing | **Leaf Ward** · Ba lá xếp thành mặt chắn trên từng đồng đội sống. | **Verdant Aegis** · Hai nhánh đan mái tán, sau đó thu về dấu khiên lá trên từng người nhận. |
| Gem | **Crystal Guard** · Ba phiến thạch anh tím dựng sát ngực Gem. Khi đỡ đòn, mặt cắt lóe trắng. Một tia khắc hình kiếm trên HUD đánh dấu đòn Kiếm được cường hóa. | **Crystal Rush** · Mũi thạch anh dài nối với chuyển động lao, tinh thể vỡ hướng ra sau đúng một địch được chọn. |
| Frostshell | **Ice Carapace** · Ba mảng băng xanh sữa ốp theo mai, góc vát đọng sương. Khi đòn trực tiếp kích Chill, một tinh thể sương xuất hiện trên kẻ vừa đánh. | **Glacier Bastion** · Sống băng trồi từ chân mục tiêu, vỡ ở đỉnh. Dấu giọt Mana phủ hai lớp sương biểu thị Deep Chill trên địch còn sống. |
| Auralis | **Dawnveil** · Một giọt sương xà cừ hồi máu, sau đó đôi cánh nhỏ khép thành khiên trên cùng đồng đội sống có tỷ lệ HP thấp nhất. | **Aurora Sanctuary** · Cánh mở thành vòm, một nhịp hồi rồi một nhịp cấp khiên cho cả đội sống. Đường xà cừ ở mép bàn và huy hiệu phe đánh dấu Radiant Field. |
| Emberhorn | **Fire Breath** · Luồng lửa cam hình lưỡi ngắn phát từ miệng, chạm mục tiêu bằng cụm than hồng. | **Inferno Roar** · Hai hàm lửa mở thành luồng xung kích dày, hội tụ thành một lần nổ trên một địch. |
| Coralfin | **Healing Wave** · Gợn nước xanh ngọc dâng thấp từ vây, một giọt nước nảy lên tại mỗi đồng đội được hồi. | **Tidal Renewal** · Hai dải triều cuộn thành vỏ sò, mở ra một đợt nước hồi phục cả đội sống, kể cả dự bị. |
| Glimwing | **Spark Relay** · Đèn đuôi lóe vàng, đốm sao tách nhánh tới các đồng đội sống khác để báo Mana. | **Guiding Aurora** · Dây sao đi từ đèn tới đồng đội nhận Mana, sau đó một màn sáng rủ xuống cả đội sống để báo hồi máu. |
| Ashclaw | **Cinder Roar** · Vảy đá núi lửa khóa vào vai, rãnh dung nham đỏ hắt sáng. Phản đòn dùng mảnh than bật ngược khi có sự kiện phản sát thương. | **Caldera Break** · Vết nứt đỏ chạy theo góc khung bàn, để lại huy hiệu miệng núi lửa và số lượt. Burning Field ảnh hưởng cả hai phe. |
| Thornpaw | **Briar Mark** · Ngạnh gai phóng vào địch rồi để lại nụ hạt có gai nếu địch còn sống. Búp bung và vỏ tách ở lần kích Seed thực tế. | **Wild Hunt** · Một vệt móng gai cong xé qua đích, giọt nhựa chạy ngược về Thornpaw khi có HP hồi thực nhận. |
| Duskfox | **Dusk Fang** · Hai nanh tím khép cùng lúc trên một đích. Với nhánh cường hóa khi địch dưới 40% HP trước đòn, thêm bóng nanh đậm phía sau. | **Nightfall** · Đuôi khói kéo thành một nhát chém chéo. Nét chốt đen chỉ xuất hiện ở lần thực sự kết liễu. |
| Noctyra | **Lunar Imprint** · Tia từ tinh thể ngực khắc trăng khuyết lên địch còn sống. Chấm ở tâm biểu thị phần thưởng sát thương còn sẵn dùng. | **Eclipse Weave** · Hai dải tím bạc khép thành đĩa nhật thực trên đích. Xuyên khiên dùng một sợi luồn qua mặt chắn khi đúng nhánh Mark của Noctyra. Kết liễu có nhịp đĩa khép riêng. |

Các mảnh dùng chung giữa nhiều pet gồm lóe sáng ngắn tại điểm chạm, hạt tàn dần và nền dấu nhỏ cho ô dự bị. Mỗi loại khiên có hình duy trì, nét trúng và mảnh vỡ theo vật liệu riêng. Dấu Seed, Chill, Deep Chill, Lunar Mark và hai loại field cần đọc được qua hình dạng ở kích thước HUD. Giữ số lượt và giá trị khiên bằng chữ giao diện để dùng được trên cả PC và điện thoại.

## Thứ tự sản xuất và mốc duyệt

| Đợt | Khối lượng | Điều kiện hoàn thành |
| --- | --- | --- |
| 1 · Duyệt khiên mẫu | 2 chiêu Leafwing, bộ lá dùng chung và mẫu Guard từ ngọc để đối chiếu | Ở 390 px, xem được mặt pet, phân biệt được khiên lá với Guard và phân biệt hai lần ra chiêu khi che tên. Thử một lần làm mới, một đòn tiêu hao và một lần thực sự vỡ. |
| 2 · Hoàn thiện nhóm phòng thủ | 6 chiêu Gem, Frostshell, Auralis | So bốn vật liệu trên cùng một dáng pet trong bản duyệt mỹ thuật. Trong trận, thử Gem có cả Crystal Guard và Leaf Ward, rồi thử Dawnveil lên dự bị. |
| 3 · Đạn và đường truyền hỗ trợ | 6 chiêu Emberhorn, Coralfin, Glimwing | Lửa trúng đúng một trong ba dummy. Hồi/Mana đến đúng các ô đội, kể cả lúc hàng dự bị thu gọn. Thứ tự Mana rồi hồi máu đọc được. |
| 4 · Field, dấu và kết liễu | 8 chiêu Ashclaw, Thornpaw, Duskfox, Noctyra | Xem đủ cặp kích hoạt/bỏ qua cho phản đòn, Seed, Mark, hút máu và kết liễu. Dấu field cũ biến mất khi bị thay. Đối chiếu đủ 22 chiêu trong cảnh Practice và PvE. |

## Tích hợp và nghiệm thu

1. **Đặt đúng điểm neo.** Trong `apps/game-client/src/battle/effects/`, mở rộng ánh xạ hình theo loài và loại chiêu để khai báo neo niệm, đường bay, điểm chạm và lớp hình duy trì. Dùng bộ phát DOM/Web Animations hiện có cho hai chế độ chơi. Khớp miệng Emberhorn, đèn đuôi Glimwing và ngực Noctyra với frame phát chiêu. Bắt đầu từ mốc hiện tại, Skill phát ở 250/600 ms và Ultimate ở 504/840 ms. Chỉ phát động tác niệm một lần khi có nhiều người nhận.
2. **Phát theo kết quả combat.** Neo vào đúng phe và slot trong frame. Lấy nguồn khiên từ `shields`, giáp từ `armor`, dấu từ mục tiêu và field từ trận. So snapshot trước/sau theo cùng slot để biết lớp hao, vỡ hoặc được làm mới. Chỉ phát vỡ do đòn đánh khi có hấp thụ thật, kể cả đòn có sát thương HP bằng 0. Khi lớp hết theo lượt, dùng nhịp tan nhẹ. Trạng thái có giá trị số bằng 0 như Cinder Roar vẫn cần hình. Lúc có nhiều hiệu ứng, ưu tiên số HP, điểm khiên và huy hiệu trạng thái. Với replay cũ thiếu nguồn khiên hoặc lớp chưa nhận diện, dùng phiến Guard trung tính. Nhánh thiếu thông tin có thể dùng hình trúng cơ bản cho đến khi có dữ kiện xác nhận.
3. **Xuất và tải asset.** Giữ master PNG trong `assets/source/skills/`, các frame cùng canvas, alpha và điểm neo. Đưa WebP vào `apps/game-client/public/art/skills/`, đặt tên theo loài, chiêu hoặc trạng thái và vai trò của mảnh. Gom atlas theo pet khi các mảnh thường hiển thị cùng nhau. Dùng `npm run assets:add -- --input <source-file> --output art/skills/<name>.webp --quality 0.88`. Đo kích thước hiển thị và DPR trước khi chọn độ phân giải. Xuất lại mục đã đăng ký qua `assets/webp-assets.json` và `npm run assets:build`. Kiểm mọi đường dẫn, alpha, mép atlas và hình đã thay trước khi dọn bản runtime cũ. [Quy trình WebP](WEBP_ASSETS.md)
4. **Kiểm trên màn thật.** Ghi hình cùng đội ở desktop 1280 px và mobile dọc 390 px trên nền vàng Practice và nền xanh PvE. Duyệt frame niệm, chạm, duy trì và mất trạng thái. Kiểm đúng lớp trước/sau khi pet dùng atlas hoặc tư thế Shrine. Thử đổi pet, vào Pause, thoát trận và tắt Motion giữa chiêu. Khi tắt Motion, HUD và dấu tĩnh vẫn phản ánh trạng thái cuối. Dùng cùng seed/lệnh để đối chiếu kết quả trận.
5. **Xác nhận chi phí.** Chạy `npm run assets:check`, `npm run build -w @gemora/game-client` và `npm run test:browser -w @gemora/game-client`, mở rộng kịch bản 22 chiêu hiện có cho khiên nhiều nguồn và nhánh kích hoạt. Đo lần tung đầu và lần lặp trên cùng thiết bị. Ghi riêng số byte WebP tải về và bộ nhớ RGBA cơ sở bằng rộng × cao × 4 cho các atlas được giải mã cùng lúc. Ví dụ một atlas 1024 × 1024 chiếm 4 MiB RGBA cơ sở. Chốt kích cỡ những atlas còn lại sau khi đo mẫu Leafwing. [Test 22 chiêu hiện có](../../apps/game-client/test/skill-art.spec.mjs)
