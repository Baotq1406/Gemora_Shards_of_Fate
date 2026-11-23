# Ấn Chiến Gemora — bàn luyện tập v5, bộ quân v1

Cập nhật: 17/11/2026. Triển khai từ [kế hoạch v2](BOARD_ASSET_PLAN.md).
UI sân đấu và người rơm hiện hành: [TRAINING_ARENA.md](TRAINING_ARENA.md).

## Mở và chơi thử

Chạy `npm run dev:game`, mở <http://localhost:8080/practice> hoặc Home → Practice.
`/?preview=board` cũng mở cùng màn hình. Không cần database để thử bàn này.

1. Mở **Team & targets** để chọn 1–3 pet mẫu, hạng/số người rơm, HP/mana khởi đầu. Dùng hàng chân dung để đổi pet ra sân và chọn mục tiêu.
2. Chạm hai ô liền kề hoặc vuốt để đổi chỗ. Ghép ít nhất ba biểu tượng giống nhau.
3. Mana đủ 40 cho phép dùng kỹ năng trước nước ghép kế tiếp; mỗi hero tối đa một lần mỗi lượt.
4. Dùng Hint nếu cần. Thanh skill phía dưới đổi icon/công dụng theo pet đang ra sân.
5. Phím mũi tên chuyển ô, Enter/Space chọn, Escape bỏ chọn. Có nút tắt hiệu ứng; tôn trọng `prefers-reduced-motion`.

Bài luyện không có dữ liệu tài khoản và không giới hạn số lượt. Người rơm có HP ∞,
không mất máu, không chết và không phản công. Đổi pet giữ HP/mana/giáp và cờ dùng
skill; không tốn lượt nhưng khóa đổi tiếp trong 3 lượt ghép hợp lệ. Tắt/bật
**3-turn switch cooldown** dưới hàng pet để thử tự do, không reset phiên.
Áp dụng cấu hình hoặc Reset bắt đầu phiên luyện mới. Giao diện đã chuyển sang English.

## Luật chức năng hiện hành

| Loại | Biểu tượng | Thu 3 quân | Nơi nhận tác dụng |
| --- | --- | --- | --- |
| `attack` — Long Kiếm | Kiếm ngà trên tinh thể vàng | Power bằng 1×ATK | Địch đang focus; dùng ATK hero được chọn |
| `heal` — Sinh Tâm | Tim hồng san hô, mầm lá nhỏ | +6% MaxHP | Hero được chọn, cap MaxHP |
| `guard` — Long Thuẫn | Khiên xanh, vảy ngọc | Giáp bằng 9% MaxHP | Hero được chọn, cap 30% MaxHP |
| `mana` — Điện Tinh | Tia sét trên tinh thể cyan | +18 mana | Hero được chọn, cap 100 |
| `rage` — Long Nộ | Nắm vuốt rồng cam | +24 Nộ | Thanh chung của đội, cap 100 |
| `prism` — Lõi Định Mệnh | Lõi tam giác tím ngọc trai | Swap với một quân để thu tất cả cùng loại | Theo đúng chức năng của các quân bị thu |

Thu `n` quân dùng hệ số `n/3`. Giáp và HP làm tròn xuống; mana +6/quân, Nộ +8/quân.
Sát thương kiếm = `max(1, floor(ATK × n/3 × 100/(100+DEF)))`.
Nhận không quá phần còn thiếu ở cap; thông báo và VFX báo lượng thực nhận.

Nộ đủ 100 mở Ultimate của pet đang ra sân; người chơi chủ động bấm để tiêu
hết 100 Nộ, không tốn mana. Kiếm không còn tự tiêu Nộ hay nhận buff ×1.5.
Inferno Roar gây 360% ATK, Tidal Renewal hồi 24% max HP cả đội, Verdant Aegis
tạo giáp 24% max HP cả đội. Skill thường vẫn 180% ATK / 12% hồi / 12% giáp.
Ultimate có thể dùng cùng lượt với skill thường, không reset cờ đã dùng skill.

Giáp hấp thụ sát thương trước HP, phần còn dư hết hạn cuối lượt. Sân luyện không
có phản công nên chỉ thử được tạo giáp, không có sát thương bị chặn. Người rơm
nhận đủ damage sau DEF nhưng HP không bị trừ và giữ nguyên focus.

**Không có Resonance, không nạp mana theo hệ và không tự đánh bằng cả đội sau
mỗi swap.** Hệ nhân vật vẫn tồn tại để xác định kỹ năng nhưng bản luyện tập này
chưa có bảng khắc chế hệ.

## Special, cascade và kỹ năng

| Trường hợp | Quy tắc |
| --- | --- |
| Match 4 thẳng | Để lại Charge theo trục match; khi được thu sẽ quét hàng hoặc cột |
| Match L/T | Để lại Burst; khi được thu sẽ xóa 3×3 |
| Match 5+ thẳng | Để lại Prism; ưu tiên hơn Burst nếu cụm có cả hai hình |
| Ô tạo special | Ưu tiên ô đích swap rồi ô nguồn, sau đó thứ tự hàng/cột; chỉ chọn ô thường. Ô để lại chưa nhận thưởng |
| Special mới | Được bảo vệ trong wave tạo nó; có thể bị kích hoạt trong cascade sau |
| Charge/Burst chồng nhau | Mở rộng vùng xóa theo chuỗi, ô giao nhau chỉ tính một lần |
| Prism + Prism | Thu cả bàn, mỗi quân cấp đúng tác dụng gốc |
| Charge/Burst quét qua Prism | Prism bị thu nhưng không chọn loại để quét thêm; Prism không có thưởng riêng |
| Không còn nước đi | Tạo lại bàn có nước đi bằng RNG theo seed; bản luyện tập không bảo toàn phân bố quân/special cũ |
| Swap không tạo match | Giữ nguyên bàn, RNG, chỉ số và lượt |
| Cascade | Không tăng hệ số thưởng hoặc thêm lượt. Giới hạn an toàn 100 wave; vượt giới hạn thì trả lại toàn bộ trạng thái trước swap |

Swap/cascade giải quyết xong mới cho chọn hero, mục tiêu, cấu hình hay skill.
Sân luyện không dùng điều kiện thắng/hết 20 lượt của fixture chiến đấu thường.

Kỹ năng mẫu (40 mana, một lần/hero/lượt, không tự kết thúc lượt): Emberhorn đánh
1.8×ATK qua DEF; Coralfin hồi 12% MaxHP cho từng đồng minh sống; Leafwing tạo
giáp 12% MaxHP cho từng đồng minh sống, vẫn chịu cap 30%. Các con số dùng để
thử chức năng, chưa được cân bằng với campaign hoặc dữ liệu hero thật.

## Asset và hướng mỹ thuật

Sáu quân là artwork mới được tạo bằng image generation, theo hướng chibi fantasy,
khối dày bo tròn, viền nâu ấm, mặt cắt tinh thể lớn và chi tiết rồng tiết chế.
Kiếm là mẫu chất liệu đầu tiên; các quân tiếp theo tham chiếu mẫu này. Không cắt
hoặc dùng lại sprite trong ảnh Pokiwar. Hình rồng dùng asset có sẵn; nền sân luyện
và người rơm là artwork mới (xem TRAINING_ARENA.md). Long Nộ dùng thân thoi bo đồng bộ kiếm, phân biệt bằng vuốt
rồng và màu cam thay vì hình tròn bầu ở concept ban đầu.

| Nhóm | Đường dẫn |
| --- | --- |
| Master PNG RGBA 1254×1254 | `assets/source/board/tile-{attack,heal,guard,mana,rage,prism}-v1.png` |
| Runtime WebP 160×160 | `apps/game-client/public/art/board/tile-{kind}-v1.webp` |
| Icon HUD | `apps/game-client/public/art/board/icons/{attack,heal,guard,mana,rage}.svg` |
| Modifier | `apps/game-client/public/art/board/{charge-h,charge-v,burst}.svg` |
| Metadata canvas/pivot/bounds | `apps/game-client/public/art/board/board-assets-v1.json` |
| Manifest export | `assets/webp-assets.json` |
| Khung, ô, selected, hint | `apps/game-client/src/board/board-preview.css` |

Khung/ô dùng CSS thay bitmap để giữ độ nét và co giãn; không cần nine-slice.
Modifier là lớp SVG riêng trên quân gốc. VFX dùng lại icon bay tới HUD/mục tiêu,
nhấp sáng nơi nhận, pop khi thu và chuyển động swap/rơi. Không xuất sprite sheet
trùng lặp cho mọi loại hoặc mọi trạng thái. Reduced motion giữ số và log phản hồi.

## Dung lượng và chất lượng

| Số đo cho 6 quân | Giá trị |
| --- | --- |
| Master PNG, tổng file | 7,334,895 byte |
| PNG cùng kích thước 160×160, baseline canvas | 214,269 byte |
| WebP runtime, quality 0.88 | 50,910 byte ≈ 49.7 KiB |
| Giảm file so với PNG cùng kích thước | 76.2% |
| Pixel RGBA danh nghĩa ở runtime | 614,400 byte = 600 KiB |

Giảm từ master xuống runtime bao gồm **cả resize và encoding**, không phải chỉ
đổi đuôi WebP. WebP ở cùng số pixel không giảm decoded RGBA. Con số 600 KiB
không tính overhead, mipmaps hoặc bản sao; 49 ô tái sử dụng 6 nguồn ảnh.

Xuất bằng pipeline của dự án với `--quality 0.88 --width 160`, giữ alpha và
tỉ lệ. Kích thước này phục vụ quân khoảng 40–60 CSS px và gallery 64 CSS px ở
các viewport đã thử; không cung cấp texture đủ native cho mọi DPR/zoom tùy ý.

Đo sau tích hợp: ở desktop 1440 px, ảnh quân 53.16 CSS px (DPR 2); ở mobile
390/360 px, ảnh quân lần lượt 41.36/37.31 CSS px (DPR 3). Gallery là 64 CSS px
desktop và 44 CSS px mobile. Texture 160 px đủ cho các trường hợp đo này;
không có tràn ngang ở cả ba viewport.

Đã xem ảnh trên nền sáng/tối ở 32/40/48/64 px, grayscale và mô phỏng thiếu sắc
xanh lục. Kiếm/tim/khiên/sét có hình riêng; Nộ cần nhãn và bài luyện để hiểu tác
dụng tích lũy. Đây là kiểm tra nội bộ, chưa phải thử hiểu icon với người chơi mới.

![Soát bộ quân và modifier](previews/board/asset-review.png)

## Mã nguồn và kiểm tra

- `packages/game-core/src/index.ts`: logic thuần, clone trạng thái đầu vào, RNG xorshift theo seed, phát `Frame[]` cho renderer.
- `apps/game-client/src/board/board-preview.ts`: render HUD/board, pointer/keyboard, hint, frame playback và khóa input.
- `apps/game-client/src/bootstrap.ts`: lazy load route luyện tập.
- `apps/game-client/src/preview/player-preview.ts`: nút Practice ở dock Home.
- `scripts/inspect-board-assets.mjs`: kiểm kích thước/alpha, so sánh baseline và xuất bảng review. Không sửa artwork.

Các lệnh đã chạy thành công:

```powershell
npm test -w @gemora/game-core
npm run build -w @gemora/game-client
npm run test:browser -w @gemora/game-client -- board.spec.mjs home-landmarks.spec.mjs player-flow.spec.mjs webp-assets.spec.mjs
node scripts/inspect-board-assets.mjs
```

28 test engine; 9 test sân luyện, cùng bộ hồi quy client.
Build gồm kiểm asset, lint, TypeScript và Vite. Browser kiểm desktop 1440 px,
mobile 360/390 px, DPR 3, swipe, bàn phím, reduced motion, khóa khi animation,
skill đủ mana, Ultimate đầy Nộ, cooldown đổi pet 3 lượt và toggle phòng tập,
English UI, không dim lúc busy, dummy bất tử, trúng đúng mục tiêu, ảnh tải thành công
và không có request ghi dữ liệu. Bài thử chỉ còn trong test engine.

![Bàn luyện tập desktop](previews/training/board-desktop-v5.png)

## Ranh giới triển khai

Bản này chạy được các tác dụng của asset trong trận luyện tập trên client.
Không nối battle API, không lấy đội hình/stat tài khoản, không lưu trận hoặc cấp
thưởng. Campaign, networking, replay server, chống gian lận, cân bằng dài hạn và
renderer PixiJS chưa nằm trong bản tích hợp này. Trước khi cấp thưởng thật,
server phải tự xác thực và tính trận từ seed/input, không tin kết quả client.
