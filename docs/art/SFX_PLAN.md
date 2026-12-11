# Gemora · Kế hoạch âm thanh hiệu ứng

Ngày 11/12/2026 · [Nghe thử 50 âm](../previews/sfx.html) · [Thư mục WAV](../../apps/game-client/public/audio/sfx/) · [Nguồn và công thức phối](../../assets/source/sfx/mixes.js)

Mở `docs/previews/sfx.html` bằng trình duyệt ngay trong bản sao dự án. Chọn **Combo ngọc**, **Khiên pha lê** hoặc **Mở thưởng** để nghe theo chuỗi. Bấm từng ô để so sánh, dùng **Dừng** hoặc phím Esc để ngắt. Các chuỗi này phát lần lượt để dễ nghe từng âm. Thời điểm trong game sẽ theo hoạt ảnh thực tế.

Đã tích hợp sáu nhóm SFX WAV vào game client. Sảnh, Practice, PvE và Prism Shrine dùng chung cài đặt âm thanh theo thiết bị. Khi nghe duyệt, bắt đầu với **ghép ngọc và đỡ đòn trong Practice** vì đây là hai chuỗi lặp nhiều nhất.

## 1. Bộ âm đã chuẩn bị

Âm chủ đạo của Gemora là tiếng gõ tinh thể có đuôi ngân ngắn. Nút bấm và vật phẩm dùng tiếng gỗ, vải, giấy hoặc kim loại nhẹ. Các nốt ngân được phối quanh La 440 Hz để có thể nghe liền mạch với giai điệu Summon. Dành âm trầm và đuôi ngân dài cho chiêu mạnh, Fate Prism và phần thưởng hiếm.

| Nhóm trong [audio/sfx](../../apps/game-client/public/audio/sfx/) | Số file | Cách nghe và tiêu chí duyệt |
| --- | ---: | --- |
| [board](../../apps/game-client/public/audio/sfx/board/) | 9 | Đổi đúng, trả ngọc khi đổi sai, ghép 3, hai nhịp combo, tạo ×2, nổ T/L, Fate Prism và rơi. Nhắm mắt vẫn phân biệt được ghép 4 với ghép 5. |
| [battle](../../apps/game-client/public/audio/sfx/battle/) | 11 | Đổi pet, trúng thường, chí mạng, né, dựng/đỡ/vỡ khiên, hồi HP, nhận Mana, đầy Nộ và báo chiêu. Âm khiên vỡ phải khác hẳn âm đỡ. |
| [skills](../../apps/game-client/public/audio/sfx/skills/) | 7 | Sáu chất âm thử cho lửa, băng, nước, lá, ánh sáng, bóng tối và một nhịp tụ lực. Dùng để định hướng cho [22 chiêu của 11 pet](PET_SKILL_VFX_PLAN.md). |
| [summon](../../apps/game-client/public/audio/sfx/summon/) | 12 | Nghi thức bốn nhịp, chuyển pet, mở sổ, nhấc thẻ, vỏ trứng, khóa rương và ba tín hiệu 3★, 4★, 5★. Giữ nốt mở đầu chung, tăng số nốt và độ ngân theo sao. |
| [ui](../../apps/game-client/public/audio/sfx/ui/) | 5 | Chạm, quay lại, xác nhận, lật trang và thao tác chưa hợp lệ. Thử bấm nhanh khi chọn đội hoặc thay trang bị. |
| [rewards](../../apps/game-client/public/audio/sfx/rewards/) | 6 | Vàng, gắn đồ, rèn, đóng dấu nhận quà, thắng và thua. Âm nhận quà chỉ phát sau khi giao dịch thành công. |

Tổng cộng **1.473.496 byte** cho 50 file WAV PCM 16-bit, mono, 32 kHz. Thời lượng từ 76 đến 1.470 ms. Mức đỉnh từng file từ −17 đến −6 dBFS. Mức đỉnh giúp kiểm soát vỡ tiếng. Độ lớn cảm nhận còn phải kiểm tra trên loa điện thoại, tai nghe và khi nhiều âm cùng phát.

## 2. Nguồn tải và giấy phép

Bốn gói gốc được lưu nguyên ZIP trong [assets/source/sfx](../../assets/source/sfx/). Mỗi gói công bố [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Bản giấy phép nằm trong `License.txt` của từng gói Kenney và `LICENSE.txt` kèm `README.txt` của PixelArtVFX.

| Tác giả và trang gốc | Bản lưu | Mẫu được dùng | Chất liệu |
| --- | --- | ---: | --- |
| Kenney · [Interface Sounds](https://kenney.nl/assets/interface-sounds) | [kenney_interface-sounds.zip](../../assets/source/sfx/kenney_interface-sounds.zip) | 14 | Chạm, chuyển trạng thái, thủy tinh |
| Kenney · [Impact Sounds](https://kenney.nl/assets/impact-sounds) | [kenney_impact-sounds.zip](../../assets/source/sfx/kenney_impact-sounds.zip) | 36 | Gỗ, chuông, va chạm, tinh thể, kim loại |
| Kenney Vleugels · [RPG Audio](https://kenney.nl/assets/rpg-audio) | [kenney_rpg-audio.zip](../../assets/source/sfx/kenney_rpg-audio.zip) | 11 | Giấy, vải, chốt, bản lề, đồng xu |
| PixelArtVFX · [Magic](https://pixelartvfx.com/free-assets/sounds/magic/) | [magic-sfx.zip](../../assets/source/sfx/magic-sfx.zip) | 5 | Lửa, băng, bong bóng, hồi máu và tụ lực |
| File người dùng cung cấp | [Click_sound_effect.mp3](../../assets/source/sfx/Click_sound_effect.mp3) | 1 | Nhịp click đầu tiên cho nút bấm |

Đã dùng **67 mẫu nguồn riêng biệt**. Trong [mixes.js](../../assets/source/sfx/mixes.js), `sfxPacks` trỏ đến các gói ZIP và `sfxFiles` trỏ đến các file lẻ. Ví dụ, `hit/impactGlass_light_004` là `Audio/impactGlass_light_004.ogg` trong Impact Sounds. Mỗi `take` ghi thời điểm bắt đầu, độ lớn tương đối và tốc độ. Các lớp `bell` là nốt tổng hợp riêng cho Gemora. Có thể truy ngược từng WAV về các mẫu ban đầu.

## 3. Tìm tiếp theo thứ tự nào

| Ưu tiên | Cần tìm | Từ khóa và nơi nghe thử | Cách chọn |
| --- | --- | --- | --- |
| 1 · Bàn ngọc và khiên | Hai biến thể ghép 3 và một lớp vỡ khiên giòn hơn | `soft glass tap`, `crystal clink`, `ceramic crack`. Lọc tiếp Impact Sounds có sẵn. | Giữ cùng cao độ giữa các biến thể ghép 3 để người chơi nhận ra khi combo lên nốt. Loại tiếng kính vỡ chói dễ lẫn với nổ T/L. |
| 2 · Nước và lá | Sóng ngắn cho Coralfin, lá non xòe cho Leafwing | `small water splash`, `droplet plop`, `leaf flutter`, `soft foliage rustle`. Thử [bộ âm nước của rubberduck](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) và tìm từng bản thu CC0 trên [Freesound](https://freesound.org/). | So sánh với bản đang giả lập bằng bong bóng, giấy và vải. Chọn âm khô, không lẫn tiếng nền. Không lặp lại tiếng hồi cho từng thành viên khi hồi cả đội. |
| 3 · Trứng và rương | Vỏ nứt hai nhịp, tiếng rương bật chốt | `eggshell crack close mic`, `small wooden latch`, `tiny hinge`. Đối chiếu [bộ gỗ và kim loại của rubberduck](https://opengameart.org/content/100-cc0-metal-and-wood-sfx). | Bản trứng hiện phối tiếng gỗ, nút và thủy tinh. Ưu tiên tiếng vỏ thật, nhẹ, rõ trong khoảng 100–250 ms. Tiếng mở vật chứa phải nhường chỗ cho tiếng sao. |
| 4 · Cá tính pet | Tiếng kêu ngắn, vận sức và cánh nhỏ | `cute creature chirp`, `wing flap small`, `short soft growl`. Nghe chọn từ [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx). | Thử trước với Gem, Emberhorn và Noctyra. Loại tiếng gầm quá dữ, giọng người rõ lời, đoạn có nhạc hoặc tiếng nền dài. |

Mỗi lượt thử chọn 2–3 ứng viên cho một hành động. Ghi tác giả, URL gốc, ngày tải, giấy phép từng file và tên file trước khi xử lý. Ưu tiên CC0 cho tài nguyên cần chia sẻ trong repo. Nếu gặp điều khoản giới hạn phân phối file gốc, giữ liên kết để xem xét trước khi đưa vào kho. Các nguồn ở bảng tìm tiếp là đề xuất, chưa nằm trong bốn gói đã tải.

## 4. Kế hoạch thử trong game

1. **Practice trước.** Tại [battle-presenter.ts](../../apps/game-client/src/battle/battle-presenter.ts), phát một âm cho mỗi đợt `clear`. Nếu có nhiều cụm, ưu tiên `prism` → `burst` → `double` → `match`. Nhận ×2 mới bằng thay đổi của ô giữa hai snapshot vì [luật tạo ×2](../../packages/game-core/src/battle/battle.ts) dùng `upgrades`. Đừng phát lại âm tạo khi thu một viên ×2 cũ. Khi ngọc tự rơi, chuyển sang `cascade`, rồi `chain` và giữ nguyên cao độ. Chỉ phát `land` một lần cho cả đợt. Nước đổi sai phát `invalid` lúc trả ngọc tại [battle-screen.ts](../../apps/game-client/src/battle/battle-screen.ts).
2. **Chiến đấu và PvE.** Dùng điểm va chạm của [battle-motion.ts](../../apps/game-client/src/battle/effects/battle-motion.ts). Âm hành động của pet đến sau khi bàn ổn định. Chọn theo kết quả thực tế của đòn đánh, tránh cộng dồn tiếng né, đỡ và trúng. Báo chiêu một lần khi quái vừa vào trạng thái chuẩn bị. Khi bỏ qua hoạt ảnh hoặc rời trận, hủy các âm đang chờ. Không thêm logic âm thanh vào game-core, AI hay server.
3. **Summon.** [Đoạn mở đầu](../../apps/game-client/src/home/prism-shrine.ts) phát bốn âm ở các mốc 0, 1.010, 1.930 và 2.420 ms cho mọi lượt quay. Khi [mở từng thẻ](../../apps/game-client/src/home/shrine-reveal.ts), tiếng nứt hoặc bật khóa phát ở 46% hoạt ảnh, tiếp theo là một âm theo sao tại 56%. Khi Skip, tắt Sound hoặc đóng màn, dừng các âm đã đặt lịch.
4. **Sảnh và phần thưởng.** Thử thay đội, gắn đồ, Forge, check-in, thắng và thua. Chỉ phát cho thao tác đã nhận, tránh lặp khi giao diện vẽ lại. Đề xuất tải theo màn, mở âm thanh sau tương tác đầu tiên và giữ nút tắt âm hoạt động độc lập với Motion.

**Tiêu chí duyệt.** Thử 20 lượt Practice, gồm bốn bài [ghép đặc biệt](../gameplay/MATCH_RULES.md), một trận PvE và một lượt Summon ×10 có Skip. So sánh ở cùng âm lượng. Ghi lại âm quá chói, bị che, phát trễ hoặc lặp ngoài ý muốn, rồi chỉnh đúng lớp trong công thức. Kiểm tra thêm trên điện thoại thật trước khi chốt.

## 5. Xuất lại khi thay mẫu

Sửa `assets/source/sfx/mixes.js`, giữ ZIP gốc ngoài `public`. Chạy từ thư mục gốc của repo với Playwright và Edge như bộ xuất ảnh. Trên Windows dùng `tar.exe`, các hệ khác dùng `unzip`. Lệnh đầu ghi lại các WAV có trong danh sách. Lệnh thứ hai chỉ kiểm tra.

```sh
node scripts/sfx-assets.mjs
node scripts/sfx-assets.mjs --check
npm run build -w @gemora/game-client
```

Kiểm tra gồm giải mã, định dạng, thời lượng, mức đỉnh, điểm đầu/cuối sóng và WAV thừa. Mở lại [trang nghe thử](../previews/sfx.html) để duyệt cảm giác. Khi có nhóm mới, thêm tên hiển thị vào trang nghe thử.

## 6. Lộ trình tích hợp vào game client

Đề xuất dành **4–5 ngày công cho một lập trình viên**, gồm một vòng nghe và chỉnh trên thiết bị thật. Mốc duyệt đầu tiên là một lượt Practice hoàn chỉnh, từ đổi ngọc đến khi pet đánh và khiên phản hồi. Có thể triển khai mốc này với các WAV hiện có.

| Đợt | Công việc và nơi tích hợp | Điều kiện hoàn thành |
| --- | --- | --- |
| 1 · Bộ phát và Settings (½–1 ngày) | Đặt bộ phát Web Audio dùng chung ở `src/app/`, với danh sách ID khớp đường dẫn WAV, một AudioContext và gain tổng. Mở khóa từ thao tác người dùng, tải và giải mã theo nhóm khi vào màn, dùng lại buffer đã tải. Thêm **Sound effects** và **SFX volume** vào Settings ở sảnh và trong trận. | Đổi mức âm có hiệu lực ngay và giữ sau F5. Mute ngắt cả âm đang ngân. Khi trình duyệt khóa âm, tải chậm hoặc một file lỗi, người chơi vẫn thao tác bình thường. |
| 2 · Practice (1 ngày) | Nối `board` tại presenter và điểm trả ngọc sai ở battle screen. Thêm tiếng đánh, dựng khiên, đỡ và vỡ khiên tại nhịp áp dụng kết quả. Thử cả renderer Pixi và DOM vì hai đường hiển thị dùng chung presenter. | Duyệt 20 lượt theo mục 4. Một đợt xóa có một âm nổi bật, cả đợt rơi có một tiếng chạm đáy. Phân biệt được đổi sai, tạo ×2, nổ T/L, Prism và vỡ khiên khi nghe trên điện thoại. |
| 3 · PvE và kỹ năng (1 ngày) | Tái sử dụng luồng Practice trong PvE. Hoàn thiện các tín hiệu chiến đấu và gắn 22 chiêu vào âm tụ lực, chất âm của chiêu và thời điểm áp hiệu ứng tại `battle/effects/`. Hai chiêu của cùng pet có thể dùng nhịp khác nhau. | Thử cả lượt người chơi và quái, kiểm tra né, chí mạng, báo chiêu, đổi pet, chiêu nhiều mục tiêu. Pause, thoát hoặc bỏ qua giữa chiêu phải hủy âm đang chờ. |
| 4 · Sảnh, giao dịch và Prism Shrine (1 ngày) | Gắn `ui` ở thao tác điều hướng, `rewards` ở kết quả đã xác nhận. Chuyển `shrine-sound.ts` sang bộ phát chung, giữ các mốc hình ở mục 4. Khi mở thẻ, thay lớp âm tổng hợp tương ứng bằng WAV. | Check-in, trang bị, Forge và kết quả trận phát đúng một lần. Thử Summon ×1, ×10, mở từng thẻ, Skip, Replay, đóng giữa chừng và tắt Motion. Âm báo sao chỉ đến khi thẻ lộ kết quả. |
| 5 · Cân âm và nghiệm thu (½–1 ngày) | Nghe cùng kịch bản trên loa điện thoại, tai nghe và máy tính. Kiểm tra tải nguội, tải lại, chuyển tab, vào lại màn và tắt âm giữa cascade. Chỉnh gain của từng cue trước khi quyết định phối lại WAV. | Build client và các bài browser test liên quan đều qua. Không còn tiếng trễ từ màn cũ, âm phát đôi hoặc tín hiệu quan trọng bị tiếng rơi và UI che mất. |

### Quy ước phát cho 50 hiệu ứng

Các tên trong bảng là tên WAV bên trong từng thư mục. Điểm kích hoạt thuộc lớp hiển thị của client để mô phỏng AI, xác minh replay trên server và việc vẽ lại HUD luôn độc lập với âm thanh.

| Nhóm | Điểm kích hoạt đề xuất |
| --- | --- |
| `board` · 9 | `swap` khi bắt đầu đổi hợp lệ, `invalid` lúc trả ngọc. Mỗi đợt xóa chọn theo thứ tự `prism` → `burst` → `double` nếu vừa tạo ×2 → `match` ở đợt đầu, `cascade` ở đợt tự ghép đầu tiên hoặc `chain` từ đợt tự ghép thứ hai. `land` phát nhẹ một lần khi cả đợt rơi kết thúc. |
| `battle` · 11 | `switch` lúc đổi pet. Ở nhịp va chạm, chọn một âm chính theo kết quả: `dodge` cho né, `break` cho khiên vỡ, `block` cho khiên đỡ, `critical` cho chí mạng hoặc `hit` cho đòn thường. `guard` khi dựng khiên, `heal` và `mana` khi thực nhận, `rage` khi vừa đầy Nộ, `warning` khi quái bắt đầu báo chiêu. |
| `skills` · 7 | `charge` ở nhịp lấy đà nhìn thấy được. Chọn một trong `fire`, `frost`, `water`, `leaf`, `light`, `dark` theo VFX thực tế của chiêu. Với chiêu đánh hoặc hồi cả đội, phát một lần tại tác động chính. Chỉ giữ thêm tiếng chiến đấu nếu nó báo kết quả người chơi cần biết, ví dụ vỡ khiên. |
| `ui` · 5 | Nút thông thường dùng `tap` từ một nhịp trong bản gốc `assets/source/sfx/Click_sound_effect.mp3`. Đóng hộp thoại bằng Escape hoặc bấm bên ngoài phát `back`. `blocked` báo thao tác bị từ chối. `page` và `confirm` có trong bộ mẫu nghe thử. |
| `rewards` · 6 | `claim` khi nhận quà thành công, `gold` khi vàng đến ví (một lần cho cả cụm), `equip` sau khi đã lưu trang bị, `forge` khi thao tác rèn thành công. `victory` hoặc `defeat` ở lần đầu mở kết quả trận. Khi API lỗi, tải lại dữ liệu hay mở lại bảng lịch sử, bỏ qua âm nhận thưởng. |
| `summon` · 12 | `gallery` khi người chơi đổi pet. Nút History và Rates dùng tiếng click chung. Nghi thức đi qua `awaken`, `orbit`, `launch`, `portal`. `lift` mở đầu hoạt ảnh nhấc thẻ, sau đó `egg` khi vỏ trứng nứt hoặc `chest` khi bật khóa, sau đó chọn đúng một trong `reveal-3`, `reveal-4`, `reveal-5` tại thời điểm thẻ lộ quà. Skip hủy lịch âm của các thẻ còn lại. Replay chỉ phát lại cùng kết quả theo thao tác mở của người chơi. |

### Thiết kế bộ phát

- [Bộ phát](../../apps/game-client/src/app/sfx.ts) mở AudioContext khi người dùng tương tác, tải WAV theo màn và dùng lại buffer đã giải mã. Tiếng click được giải mã trước và dùng một nguồn riêng ngoài sáu nguồn của cảnh. Các thao tác có âm riêng như đổi ngọc, dùng kỹ năng và mở thẻ đặt `data-sfx-click="off"`. Khi âm kết quả bắt đầu ngay sau thao tác, âm đó được ưu tiên. Cue tải xong sau thời điểm cần phát được bỏ qua.
- [Settings](../../apps/game-client/src/app/audio-settings.ts) dùng mức SFX mặc định 70%. Nút Sound tại Shrine điều khiển cùng cài đặt SFX toàn game. Cài đặt mới kế thừa lựa chọn `gemora.shrine.sound` nếu có.
- Khi Motion tắt, trận đấu phát một tín hiệu ngắn cho mỗi lần trình bày kết quả. Skip hoặc đóng màn hủy các nguồn phát của phiên trình diễn bằng `AbortSignal`. Chuyển tab hủy các nguồn đang phát và đã đặt lịch.

### Kiểm tra khi triển khai

Kiểm tra tự động bằng bộ phát giả ghi ID và thứ tự cue để bắt lỗi phát lặp, phát sau abort, phát thưởng khi API lỗi hoặc lộ độ hiếm sớm. Đối chiếu danh sách cue với 50 WAV và chạy các lệnh dưới đây. Nghe trực tiếp vẫn cần thiết để duyệt độ lớn và nhịp va chạm.

```sh
node scripts/sfx-assets.mjs --check
npm run build -w @gemora/game-client
npm run test:browser -w @gemora/game-client
```

## 7. Chọn nhạc nền cho Gemora

### Nhạc đã tích hợp

| Màn | Bản dùng trong game | Vòng lặp và tệp gốc |
| --- | --- | --- |
| Sảnh Gem Island và bản đồ | **Town Theme RPG** của cynicmusic | Lặp toàn bản MP3 khoảng 97,45 giây. [Nguồn CC0](https://opengameart.org/content/town-theme-rpg) |
| Prism Shrine | **Observing the Star** của yd, đăng với tên *Another space background track* | Lặp toàn bản OGG khoảng 134,43 giây. Gói ZIP gốc gồm OGG và dự án LMMS. [Nguồn CC0](https://opengameart.org/content/another-space-background-track) |
| Trận PvE | **Fairy Battles** của MintoDog | Lặp toàn bản OGG khoảng 97,33 giây. [Nguồn CC0](https://opengameart.org/content/fairy-battles) |

Tệp gốc nằm trong `assets/source/music/`. `CrystalCave.mp3` của cynicmusic được giữ để so sánh với Observing the Star. Mức RMS tính trên một kênh của Observing the Star khoảng −25 dBFS, thấp hơn khoảng 9 dB so với Crystal Cave trước khi cân âm. Chọn Observing the Star làm mặc định và hạ riêng nhạc Shrine 5 dB lúc phóng sáng hoặc lộ sao. Skip hủy phần hạ nhạc đi cùng SFX đã đặt lịch và nhạc tiếp tục trong màn kết quả. Chuyển giữa sảnh và Shrine dùng fade 600 ms. Điều chỉnh **Music** và **Music volume** trong Settings. Mức mặc định 45%.

### Danh sách ứng viên và quy trình nghe duyệt

Ưu tiên Prism Shrine vì đây là nơi tiếng nhạc và tiếng chuông báo sao dễ trùng nhau nhất. Bốn ứng viên dưới đây được chọn theo mô tả và giấy phép CC0 trên trang từng bản. Cần nghe cùng hình và SFX trước khi quyết định bản phát hành.

| Màn | Bản để nghe thử | Điều cần nghe trong game |
| --- | --- | --- |
| Prism Shrine · phương án A | **Another space background track** của yd. Tác giả gắn thẻ astral, magical và loop. Gói có OGG và dự án LMMS. [Trang bản nhạc](https://opengameart.org/content/another-space-background-track) | Thử trước cho màn ngắm pet và xem tỉ lệ. Nền rộng, nhịp thưa là hướng mong muốn để tiếng mở cổng đứng ở phía trước. |
| Prism Shrine · phương án B | **Crystal Cave (song18)** của cynicmusic. Tác giả mô tả âm trầm, chuông và các nốt rải. [Trang bản nhạc](https://opengameart.org/content/crystal-cave-song18) | Chất tinh thể gần với mỹ thuật Gemora. So trực tiếp với A ở cùng độ lớn vì nốt rải có thể che chuông 3★ hoặc làm 5★ bớt nổi bật. |
| Sảnh Gem Island | **Town Theme RPG** của cynicmusic, dùng harp và sáo recorder. [Trang bản nhạc](https://opengameart.org/content/town-theme-rpg) | Nghe trong lúc đổi đội, nhận check-in và mở túi. Một vòng nhạc nên tiếp tục xuyên các hộp thoại ở sảnh. |
| Trận PvE | **Fairy Battles** của MintoDog. Tác giả cung cấp bản fantasy battle có thể lặp, định dạng OGG và FLAC. [Trang bản nhạc](https://opengameart.org/content/fairy-battles) | Thử trong một trận Whispering Woods có cascade và quái báo chiêu. Kiểm tra tiếng cảnh báo trên loa điện thoại khi nhạc vào đoạn dày nhất. |

1. **Dựng hai bản thử Shrine.** Dùng cùng một đoạn gameplay gồm 10 giây ngắm pet, một nghi thức ×1 và một lượt ×10 có cả trứng lẫn rương. Cân hai bản nhạc về độ lớn cảm nhận tương đương, giữ nguyên SFX. Nếu cần thử hạ nhạc, bắt đầu từ −5 dB lúc phóng sáng và trả dần sau khi tiếng báo sao kết thúc.
2. **Chọn bản chủ đạo.** Nghe trên loa điện thoại và tai nghe. Chấm mỗi bản từ 1–5 theo ba tiêu chí: hợp không khí ngôi đền, dễ nhận biết cấp sao bằng tai, và dễ chịu sau ba vòng lặp. Nếu chuông nhạc lấn tiếng mở thưởng, thử một đoạn nhạc thưa hơn trước khi chỉnh lại SFX. Ghi mốc đầu/cuối vòng lặp của đoạn được chọn.
3. **Dựng thử sảnh và PvE sau khi duyệt Shrine.** Chuyển nhạc sảnh sang Shrine trong khoảng 0,6 giây. Giữ một luồng nhạc xuyên suốt Skip, Replay và mở thẻ liên tiếp. Thử riêng tình huống đóng Shrine giữa nghi thức rồi mở lại, chuyển tab, và tắt Music trong khi vẫn bật Sound effects.
4. **Đưa bản được duyệt vào game.** Lưu tệp nguồn, tên tác giả, URL bản nhạc, giấy phép và điểm cắt vòng lặp. Xuất bản nhạc dùng trong client vào `public/audio/music/`, tải theo màn. Thêm thanh **Music volume** độc lập với SFX và ghi tác giả trong Credits. Nghe qua điểm nối ba lần trên cả hai thiết bị trước khi chốt.
