# Kế hoạch asset Skill và Ultimate cho 11 pet Gemora

Ngày 10/12/2026 · Kế hoạch và bản bàn giao 22 chiêu trong Practice, PvE và hồ sơ Pets theo phương án B.

## Bản triển khai ngày 10/12/2026

Đợt chỉnh phong cách chibi đã thay 22 icon và 14 tư thế mới bằng nét viền nâu dày, đầu lớn, chân ngắn, thân tròn và mảng sáng đơn giản. Icon dùng nền màu sáng, biểu tượng lớn và khung vàng bo mềm. Tư thế được đối chiếu trực tiếp với bộ chân dung Shrine đang dùng. Khi hiện buff trên mobile, nhãn trạng thái có hàng riêng dưới nút chiêu để hai nút giữ đủ chiều rộng.

| Atlas chibi đang dùng | Runtime WebP, byte | Kích thước | RGBA cơ sở |
| --- | ---: | --- | ---: |
| `pet-skills-chibi-v3.webp` | 308.142 | 768 × 1152 | 3.375 MiB |
| `skill-poses-chibi-a.webp` | 385.118 | 1536 × 768 | 4.5 MiB |
| `skill-poses-chibi-b.webp` | 341.376 | 1152 × 768 | 3.375 MiB |
| Tổng | 1.034.636 | 3 ảnh | 11.25 MiB |

Gói WebP giảm 71.968 byte, tương đương 6,5% so với gói đầu tiên. Kích thước pixel giữ cùng mức, RGBA cơ sở của cả ba ảnh là 11.25 MiB. Master mới ở `assets/source/skills/pet-skills-chibi-v3.png`, `skill-poses-chibi-a-cutout.png` và `skill-poses-chibi-b.png`. Đã giữ master cũ để đối chiếu và xuất lại.

Các số đo trong bảng “Bộ asset thêm mới” bên dưới ghi nhận gói đầu tiên trước lần chỉnh chibi.

Kiểm tra đợt chibi đã đạt `assets:build`, `assets:check`, build client và 3/3 bài Playwright. Hai bài chạy đủ 22 chiêu trên PC/mobile, gồm kiểm chiều rộng và chiều cao nút khi có buff. Bài còn lại kiểm alpha ở mép và khoảng cách lưới của atlas. Đã xem tư thế Glimwing và Auralis qua nút bấm Practice tại 1280 px và 390 px. Hai ảnh chạy thử bên dưới đã được cập nhật sang bộ chibi.

Đã nối đầy đủ 22 icon vào nút Skill/Ultimate và hồ sơ Pets. Bốn pet đầu tiếp tục phát 8 atlas sẵn có. Bảy pet Shrine có thêm 14 tư thế ra chiêu trong hai atlas tách nền, phối chuyển động bằng Web Animations API. Tư thế Shrine là hình chủ đạo cho mỗi chiêu.

Hiệu ứng có màu và hình theo từng loài, Ultimate có bố cục riêng. Phần phát chiêu, đường bay và va chạm đọc mục tiêu từ frame đã tính. Hồi/Mana cho dự bị có chân dung nổi khi vòng đổi pet thu gọn. Chiêu chỉ cấp trạng thái vẫn phát hiệu ứng dù lượng tác động bằng 0. Seed, phản đòn, Chill và kết liễu có định danh trình bày từ core. Dấu mục tiêu có lượt còn lại, Lunar Mark thể hiện riêng chấm bonus, field và giáp/khiên có viền theo state.

| Bộ asset thêm mới | Master PNG, byte | Runtime WebP, byte | Kích thước runtime | RGBA cơ sở |
| --- | ---: | ---: | --- | ---: |
| 22 icon | 3.181.667 | 399.954 | 768 × 1152 | 3.375 MiB |
| 8 tư thế Glimwing/Ashclaw/Frostshell/Thornpaw | 2.016.819 | 394.650 | 1536 × 768 | 4.5 MiB |
| 6 tư thế Duskfox/Auralis/Noctyra | 2.664.158 | 312.000 | 1152 × 768 | 3.375 MiB |
| Tổng | 7.862.644 | 1.106.604 | 3 ảnh | 11.25 MiB |

Dung lượng WebP bằng khoảng 14,1% bộ master PNG. Đây là gói ảnh bổ sung vào game. RGBA tính khi giải mã cả ba ảnh, trước overhead trình duyệt và mipmap. Icon tải qua CSS, atlas tư thế tải khi pet tương ứng ra chiêu. Master được giữ trong `assets/source/skills/` và bản mà công cụ xuất đã đăng ký trong `assets/source/runtime/art/skills/`.

Đã kiểm tra alpha trên nền xanh, build client và 100/100 bài kiểm tra game-core đạt. Playwright đạt 7/7 bài, gồm hai bài chạy đủ 22 chiêu ở 1280 px và 390 px, kiểm icon ở HUD/Pets, state chiến đấu và dọn lớp hiệu ứng. Các bài hồi quy Practice kiểm đổi pet, đích thứ ba, Ultimate từ Rage và tắt Motion giữa chiêu. Đã kiểm tra tư thế Dawnveil qua nút bấm Practice và xem ảnh PC/mobile.

[Ảnh Dawnveil trong Practice](../previews/companion-animation/auralis-skill-desktop.png) · [Icon trên điện thoại](../previews/companion-animation/pet-skill-icons-mobile.png)

## Hiện trạng trước triển khai

- Gem, Emberhorn, Coralfin và Leafwing đã có tổng cộng 8 atlas Skill và Ultimate. Bộ phát hiện dùng 12 frame trong 600 ms cho Skill, 20 frame trong 840 ms cho Ultimate. Bảy pet Shrine dùng chân dung tĩnh khi chiến đấu. [Atlas nhân vật](../../apps/game-client/public/art/companions/battle) · [Bộ phát clip](../../apps/game-client/src/battle/effects/battle-clips.ts) · [Ánh xạ nhân vật](../../apps/game-client/src/battle/effects/pet-art.ts)
- HUD chọn một trong ba hình theo slot mỹ thuật của pet, riêng Gem dùng hình ngọc Prism. Hai nút cùng pet có chung hình nền, Ultimate thêm nhãn ULT. Trong hồ sơ Pets, hai chiêu hiện được trình bày bằng chữ. [HUD](../../apps/game-client/src/battle/ui/practice-ui.ts) · [CSS](../../apps/game-client/src/battle/battle-screen.css) · [Hồ sơ Pets](../../apps/game-client/src/team/pet-profile.ts) · [Ảnh trận hiện tại](../previews/campaign/match-3-battle-desktop.webp)
- Tên chiêu, mục tiêu và thứ tự tác dụng dưới đây dựa trên bộ luật đang chạy. Thiết kế gốc cung cấp chủ đề của pet. [Thiết kế V2.1](../gameplay/Gemora_Pet_Skill_Design_V2.1_Detailed.docx) · [Danh mục 22 chiêu](../../packages/game-core/src/pets/skill-design.ts) · [Thực thi chiêu](../../packages/game-core/src/battle/skill-executor.ts)

## Chọn mức đầu tư

| Hướng | Bàn giao | Điểm mạnh | Đánh đổi |
| --- | --- | --- | --- |
| A · Icon trước | 22 icon dùng chung cho nút chiến đấu và hồ sơ Pets | Giải quyết nhanh việc nhận nhầm chiêu | Khi bấm chiêu, bảy pet Shrine vẫn chủ yếu dựa vào ảnh tĩnh và hiệu ứng chung |
| **B · Icon, tư thế và hiệu ứng theo chiêu** | **22 icon, 22 bộ hiệu ứng trong trận, giữ 8 atlas phù hợp và vẽ 14 tư thế ra chiêu cho 7 pet Shrine** | Người chơi nhận ra chiêu từ nút bấm đến lúc trúng. Từng pet có động tác và chất liệu riêng | Mỗi tư thế mới là một hình chủ đạo. Cần phối chuyển động và hiệu ứng để các tư thế nối tự nhiên với ảnh nghỉ |
| C · Hoạt họa từng khung | Như B, thêm chuỗi frame nhân vật đầy đủ cho cả 14 chiêu của nhóm Shrine | Diễn được chuyển động cánh, thân và đuôi phức tạp | Nếu theo nhịp hiện tại, riêng 7 pet này cần 224 ô frame. Công căn chân, kiểm nét và chi phí texture tăng |

**Đề xuất B.** Với Glimwing, đường đi của ánh sáng từ đèn đuôi tới ô đồng đội giúp đọc kỹ năng tốt hơn kéo dài hoạt họa của thân rồng. Với Gem, atlas lao sẵn có đã đủ diễn động tác, phần cần vẽ là mũi tinh thể lúc chạm và biểu tượng khác rõ với khiên. Sau đợt mẫu có thể quyết định chiêu nào đáng đầu tư thêm frame.

## Danh sách giao cho họa sĩ

Mỗi ô ghi **hình chính trên icon** trước, rồi đến diễn biến nhìn thấy khi bấm. Skill và Ultimate của cùng pet phải phân biệt được khi thu nhỏ và khi bỏ màu. Dùng bộ rồng đang có làm mẫu về tỷ lệ, nét viền, hướng nhìn và màu sắc. [Mẫu Shrine](../../apps/game-client/public/art/companions/shrine) · [Mẫu icon hiện tại](../../assets/source/skills/active-skills-v1.png)

| Pet và dấu hiệu nhận diện | Skill thường | Ultimate |
| --- | --- | --- |
| **Gem** · sừng thạch anh tím, khăn cam | **Crystal Guard** · Một mặt khiên tinh thể dựng thẳng. Ba mảnh khép quanh ngực Gem. Dấu Kiếm sáng trên HUD khi đòn kế được cường hóa. | **Crystal Rush** · Mũi tinh thể xiên có đuôi sáng. Gem hạ sừng lao theo đường thẳng, vệt tím vỡ tại đúng một mục tiêu. Dấu cường hóa Kiếm theo trạng thái riêng của nó. |
| **Emberhorn** · miệng rồng và lửa cam | **Fire Breath** · Đầu rồng nghiêng, lưỡi lửa nhọn. Một luồng lửa ngắn từ miệng tới mục tiêu rồi tắt. | **Inferno Roar** · Hàm rồng chính diện trong vòng lửa. Hai vành sóng ép dọc cùng một trục rồi hội thành một lần va chạm trên mục tiêu. |
| **Coralfin** · nước ngọc lam, bọt tròn | **Healing Wave** · Một gợn sóng ôm tim san hô. Sóng dâng thấp ở phe mình, chớp giọt nước tại các ô được hồi HP. | **Tidal Renewal** · Vỏ sò mở, giọt ngọc ở tâm. Hai dải triều cuộn thành vỏ sò rồi bung một nhịp hồi cho cả đội còn sống, gồm dự bị. |
| **Leafwing** · lá rộng, gân lá vàng | **Leaf Ward** · Một lá chắn nhìn ngang. Lá gập vào nhau trước đồng đội, viền khiên xuất hiện trên ô nhận. | **Verdant Aegis** · Tán cây thành mái vòm. Cánh lá vươn từ hai phía rồi khóa với nhau phía trên đội. HUD phản ánh lớp khiên thực tế sau lần làm mới. |
| **Glimwing** · đèn pha lê treo ở đuôi | **Spark Relay** · Đèn đuôi và hai đốm sáng rời. Glimwing nhấc đèn, tia vàng tách nhánh tới đồng đội sống khác để báo nạp Mana. | **Guiding Aurora** · Đèn dẫn một dải sao hình cung. Đốm sáng tới đồng đội trước, sau đó cung sao hạ xuống một nhịp hồi máu cho cả đội sống, gồm Glimwing. |
| **Ashclaw** · vảy đá tối, khe dung nham | **Cinder Roar** · Một phiến giáp nứt đỏ. Các phiến đá khóa vào vai và ngực. Tia phản đòn chỉ bật ngược khi combat thực sự phát sinh phản sát thương. | **Caldera Break** · Miệng núi lửa nhìn từ trên. Ashclaw dậm chân, vết nứt chạy men theo khung bàn. Biểu tượng Burning Field hiện cho cả hai phe, kèm số lượt. |
| **Frostshell** · ba chóp băng trên mai | **Ice Carapace** · Mai băng tách múi. Lớp băng ôm lưng Frostshell. Khi địch đánh trúng trong lúc còn lớp băng, hiện Chill trên kẻ đánh. | **Glacier Bastion** · Ba trụ băng dựng đứng. Một sống băng trồi dưới mục tiêu rồi để dấu Deep Chill ở HUD địch, dùng hình giọt Mana phủ sương để diễn đạt giảm Mana từ ngọc. |
| **Thornpaw** · sừng cành và nụ hồng | **Briar Mark** · Hạt có vỏ gai và một nụ. Gai phóng trúng đích, sau đó nụ hạt còn lại trên mục tiêu sống. Dùng hình hạt bung cho lần kích nổ sau. | **Wild Hunt** · Móng gai lưỡi liềm móc một giọt nhựa. Cú vồ vạch một đường cào, giọt nhựa chạy ngược về Thornpaw khi thực nhận hồi máu. |
| **Duskfox** · dáng thấp, đuôi khói tím | **Dusk Fang** · Hai nanh cong, đầu nhọn chụm vào nhau. Bóng rồng lướt sát đất rồi hai nanh khép cùng lúc. Viền cắn đậm hơn ở biến thể đánh mục tiêu dưới 40% HP trước đòn. | **Nightfall** · Vệt chém chéo cắt qua màn khói. Bóng đuôi quét qua đúng mục tiêu. Chỉ thêm nét chốt đen khi kết liễu thực sự kích hoạt. |
| **Auralis** · sừng vàng, màng cánh xà cừ | **Dawnveil** · Một cánh xà cừ úp lên giọt sương. Ánh sương chạm pet sống có tỷ lệ HP thấp nhất, rồi cánh khép thành khiên đúng pet đó, kể cả dự bị. | **Aurora Sanctuary** · Đôi cánh mở thành thánh đường. Một nhịp sáng hồi máu, cánh khép cấp khiên cho cả đội sống, sau đó để đường viền xà cừ và dấu Radiant Field cho phe mình. |
| **Noctyra** · cánh tím sao, pha lê trước ngực | **Lunar Imprint** · Trăng khuyết có tâm pha lê. Tia tím khắc trăng lên mục tiêu sống sau đòn. Trăng còn viền khi dấu vẫn tồn tại, chấm ở tâm thể hiện bonus còn dùng được. | **Eclipse Weave** · Đĩa nhật thực đan bởi hai sợi tím bạc. Hai sợi khép tại mục tiêu. Có dấu và khiên thì cho sợi đi lọt qua khiên. Nét nhật thực tắt hẳn ở nhánh kết liễu thực tế. |

## Quy cách một bộ chiêu

1. **Icon.** Một biểu tượng lớn, một nguồn sáng phía trên, viền tối ấm và khung vàng cổ đồng bộ với bộ icon hiện tại. Skill dùng một khối chính, Ultimate dùng bố cục đặc trưng thứ hai. Vẽ master vuông trong suốt, thử ở 24, 32 và 48 px ngay trên nền nút thật, cả lúc khả dụng và bị khóa. Nhãn ULT và chi phí vẫn là chữ của giao diện.
2. **Tư thế ra chiêu.** Dùng atlas có sẵn cho bốn pet đầu. Mỗi pet Shrine nhận hai hình tách nền, một tư thế cho mỗi chiêu. Khớp tỷ lệ đầu, chân chạm đất và hướng nhìn với ảnh nghỉ. Ghi điểm phát chiêu tương đối trên từng hình, ví dụ đèn đuôi Glimwing, miệng Emberhorn, ngực Noctyra. Khi nghỉ dùng chân dung hiện tại với chuyển động nhẹ.
3. **Hiệu ứng trong trận.** Mỗi chiêu có bản phác ba khoảnh khắc gồm lấy đà, phát chiêu và kết quả. Một bộ chiêu có thể ghép nét bay, hình va chạm, mặt khiên hoặc dấu trạng thái tùy cơ chế. Hạt sáng nhỏ có thể dùng chung. Neo dấu lâu dài vào HUD mục tiêu hoặc viền bàn. Giữ mặt ngọc, đồng hồ, HP và số sát thương dễ đọc.
4. **Nhịp và trạng thái.** Bắt đầu thử theo nhịp sẵn có, Skill phát ở 250 ms trên clip 600 ms, Ultimate phát ở 504 ms trên clip 840 ms. Phân biệt dấu lâu dài với chớp ra chiêu. Chẳng hạn giáp Ashclaw bám pet, Burning Field bám trận, Briar Seed bám mục tiêu. Tắt Motion giữa chừng phải đưa hình về trạng thái cuối cùng và trả quyền thao tác theo luồng trận.

## Mốc sản xuất và bàn giao

| Đợt | Pet | Sản phẩm và điều kiện chuyển bước |
| --- | --- | --- |
| **1 · Duyệt phong cách** | Gem, Glimwing, Ashclaw | 6 icon đặt vào nút thật ở kích thước PC/mobile, 6 bản phác ba khoảnh khắc và 4 tư thế mới cho hai pet Shrine. Duyệt hình tĩnh trước khi xuất bộ chạy thử trong Practice. Nhìn ra được khiên của Gem, đường Mana tới dự bị và field của Ashclaw. |
| **2 · Hoàn tất đội đầu game** | Emberhorn, Coralfin, Leafwing | 6 icon và 6 bộ hiệu ứng, dùng lại 6 atlas. Đối chiếu nước hồi máu với lá tạo khiên trên cùng đội ba pet. Lửa của Emberhorn tập trung đúng một địch trong Practice nhiều dummy. |
| **3 · Dấu và phản hồi theo đòn** | Frostshell, Thornpaw, Duskfox | 6 icon, 6 tư thế và 6 bộ hiệu ứng. Quay các cặp tình huống có/không kích hoạt Chill, Seed, hồi thực nhận và kết liễu. |
| **4 · Hai pet 5★** | Auralis, Noctyra | 4 icon, 4 tư thế và 4 bộ hiệu ứng. Thử Radiant Field thay Burning Field và Eclipse Weave khi có/thiếu Mark. Duyệt lại cả 22 icon cạnh nhau trong hồ sơ Pets. |

## Tích hợp và xuất file

- **Một ánh xạ hình theo loài và loại chiêu.** Đặt ánh xạ dùng chung cho HUD và Pets cạnh mã trình bày hình pet. Khóa là `Species` và `normal | ultimate`. Dữ liệu mô tả icon, tư thế hoặc atlas và hiệu ứng. Phần phát trong trận thuộc `apps/game-client/src/battle/effects/`. Giữ tên, chi phí và cơ chế do core cung cấp. [Cấu trúc dự án](../PROJECT_STRUCTURE.md)
- **Lấy đích và kết quả từ trận.** Dùng loài của pet đang hành động và cờ Ultimate trên frame chiêu. Phát phần lấy đà một lần, kể cả khi có nhiều đồng đội nhận hiệu ứng. Neo phần kết quả theo phe và slot thực nhận. Trên mobile khi danh sách dự bị thu gọn, hiển thị chân dung nhỏ của người nhận cạnh nút đổi pet. Các hiệu ứng trạng thái có thể mang `amount = 0`, cần xử lý cả trường hợp này. Với nhánh như kết liễu hoặc nổ Seed, nếu frame thiếu định danh thì bổ sung thông tin hiển thị tối thiểu từ nơi đã xác nhận kết quả. Tránh suy diễn bằng cách đọc chuỗi combat log. [Kiểu frame](../../packages/game-core/src/battle/types.ts) · [Bộ phát hiện tại](../../apps/game-client/src/battle/effects/battle-motion.ts)
- **Nơi lưu.** Đề xuất master icon và VFX ở `assets/source/skills/<species>/`, master tư thế ở `assets/source/companions/<species>/`. Runtime icon và VFX ở `apps/game-client/public/art/skills/<species>/`, tư thế ở `apps/game-client/public/art/companions/battle/`. Ví dụ cho hai file khác mục đích là `art/skills/glimwing/spark-relay-icon.webp` và `art/skills/glimwing/spark-relay-spark.webp`.
- **Xuất theo quy trình dự án.** Giữ master PNG và các frame đã căn. Dùng `npm run assets:add -- --input <source-file> --output art/<name>.webp --quality 0.88` cho ảnh mới. Kiểm tra kích thước hiển thị và DPR trước khi chọn chiều rộng. Cập nhật mục đã đăng ký trong `assets/webp-assets.json` rồi chạy `npm run assets:build`. Giữ alpha, lưới và anchor. [Quy trình WebP](WEBP_ASSETS.md)
- **Tải và đo.** Tải icon của các chiêu đang hiển thị. Ưu tiên VFX và tư thế của pet ra sân, giải phóng tham chiếu khi thoát trận. Khi chờ decode, dùng ảnh nghỉ và phản hồi hiện có để tiếp tục lượt. So byte tải lạnh, thời gian decode lần đầu và bộ nhớ RGBA theo kích thước ảnh trên cùng thiết bị trước/sau. Ví dụ một atlas 1024 × 1024 tương đương 4 MiB RGBA cơ sở, dù file WebP trên mạng nhỏ hơn nhiều.

## Nghiệm thu

- Đủ 11 cặp, mỗi icon tương ứng đúng tên trong Pets, Practice và PvE. Ở 24 px, người thử phân biệt được Skill với Ultimate khi tạm che nhãn ULT. Kiểm viền alpha, độ sáng trên nền cỏ và vị trí chân khi trở về ảnh nghỉ.
- Thử mỗi chiêu với Motion bật và tắt, trên PC và điện thoại dọc. Kiểm đúng đích khi có ba dummy, dự bị nhận hồi/Mana, pet gục, số thực nhận bằng 0, đổi pet, mở Pause và thoát trận lúc đang phát. Đảm bảo dấu và field cập nhật đúng sau khi bị thay hoặc hết lượt. Đối chiếu cùng seed/lệnh để kiểm kết quả chiến đấu với Motion bật và tắt.
- Khi có asset thực, chạy `npm run assets:check`, `npm run build -w @gemora/game-client` và các test Playwright liên quan qua `npm run test:browser -w @gemora/game-client`. So ảnh desktop/mobile và nhịp khung hình lần tung đầu với lần lặp. Ghi riêng tổng byte WebP và bộ nhớ ảnh giải mã cho từng đợt.
