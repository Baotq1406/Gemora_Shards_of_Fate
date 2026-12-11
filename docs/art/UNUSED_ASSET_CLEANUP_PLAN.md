# Dọn asset không dùng trong Gemora

## Kết quả triển khai ngày 11/12/2026

| Nhóm đã gỡ | Số file | Byte |
| --- | ---: | ---: |
| `public/art/` | 17 | 3.854.488 |
| PNG nguồn hoặc atlas đã thay thế | 27 | 51.114.063 |
| Ảnh preview cũ không còn liên kết | 9 | 15.348.921 |
| Bản sao PNG skill mới, chưa được Git theo dõi | 3 | 7.862.644 |
| **Tổng** | **56** | **78.180.116** |

17 file runtime gồm các ứng viên ở bảng dưới và chân dung Auralis cũ. Preview Pets đã chuyển sang chân dung `auralis-paw-retouch.webp` đang dùng trong game. Đã gỡ 15 mục trong manifest và cập nhật các script đóng gói. Battle dùng chân dung tĩnh trong lúc chờ, nên các script chỉ xuất chân dung và atlas hành động cần thiết. Bộ atlas hoạt ảnh tại sảnh vẫn có hai cỡ theo DPR. Nguồn và runtime audio được giữ theo cue, preview nghe thử, công thức phối và giấy phép.

27 PNG được gỡ gồm 15 bản nguồn của WebP đã nghỉ, master `home-compact-v1.png`, 9 bản nền sảnh cũ và 2 bản nền `nature-meadow` đã thay. Ngoài 6 bản sảnh bên dưới, nhóm này gồm `fountain-plaza-pc.png`, `garden-courts.png` và `plaza-pc-v1.png`. Nhóm preview gồm 5 ảnh `campaign/pve-minimal-*-desktop.png` và 4 ảnh thử đường Arena `home-arena-{after,approach,before,detail}.png`. Các ảnh có liên kết trong tài liệu hoặc dùng cho QA hiện tại được giữ. Danh mục giữ cả những master của game chưa được đăng ký trực tiếp trong manifest, như sheet key pose, sprite landmark và nguồn của các bản crop.

Ba file skill trùng byte giữ bản chuẩn trong `assets/source/skills/`. Đã thử trích xuất đủ 53 file còn lại từ commit `fffa7b1965253949aaaa5b8e9a517c4d3c2f24a9` và đối chiếu SHA-256 với từng file trước khi gỡ. Ví dụ, khôi phục một master vào working tree bằng `git restore --source fffa7b1965253949aaaa5b8e9a517c4d3c2f24a9 -- assets/source/home-compact-v1.png`. Đợt này giảm 70.317.472 byte file đã được Git theo dõi trong checkout, cộng 7.862.644 byte file chưa commit. Dung lượng lịch sử Git vẫn chứa các bản có thể khôi phục.

`assets:check`, build game client và Admin Dashboard, cùng 100 test game-core đều đạt. Pipeline xuất lại đủ 144 mục đã đăng ký và không tạo lại file đã gỡ. 25 PNG chân dung và atlas hành động của pet/quái trùng byte khi so đầu ra của hai bản script đóng gói. Bản build game bỏ 3.854.488 byte asset đóng gói. Con số này là kích thước file, còn các asset đó vốn không được giải mã trong luồng chơi hiện tại.

Đã kiểm tra sảnh, Practice, Summon trứng/rương và boss Elderbloom trên desktop và mobile, cùng nền đăng nhập Admin Dashboard. Trong 92 test trình duyệt đã chọn, 85 đạt sau khi chạy lại ba bài kiểm tra skill từ thư mục client, 5 luồng cần cơ sở dữ liệu `_test` được bỏ qua. Hai lỗi còn lại tái hiện trước đợt dọn gồm điểm bấm Practice ở `2560×1080` và thao tác checkbox đổi pet của bài kiểm tra khiên Gem ở `390px`.

Các bảng phía dưới ghi số liệu và nhận định trước khi thực hiện, gồm cả file đang được Git theo dõi và file mới chưa commit vào thời điểm rà soát.

## Dung lượng hiện tại

| Khu vực | Số file | Dung lượng trên đĩa theo kích thước file | Phần đã được Git theo dõi |
| --- | ---: | ---: | ---: |
| `apps/game-client/public/art/` | 208 | 24,38 MB | 23,12 MB |
| `apps/game-client/public/audio/` | 53 | 6,75 MB | 0 MB |
| `apps/game-client/public/fonts/` | 2 | 0,31 MB | 0,31 MB |
| `assets/source/` | 317 | 297,30 MB | 259,77 MB |
| `docs/previews/` | 68 | 61,15 MB | 53,49 MB |

MB trong bảng là 1.000.000 byte. Số liệu tính ảnh, audio, font và các gói nguồn media. `node_modules`, `dist`, file tạm và cache nằm ngoài thống kê. Ba WebP đã được đánh dấu xóa trong working tree trước đợt rà soát (`auralis-claws`, `ember-blade`, `leafguard`) đã được loại khỏi số liệu.

## Lô đầu tiên trong `apps/game-client/public/`

| Ứng viên | File | Byte | Bằng chứng và việc cần làm trước khi gỡ |
| --- | ---: | ---: | --- |
| `art/home/compact-v1.webp` | 1 | 224.404 | Sảnh hiện dùng `base-v3.webp` và `base-v4.webp`. `compact-v1.webp` chỉ xuất hiện trong ghi chú cũ và `scripts/package-companion-animation.py`. Bỏ phần xuất nền cũ khỏi script và cập nhật ghi chú. Master `assets/source/home-compact-v1.png` được xét riêng ở đợt nguồn. |
| `art/companions/battle/{fire,water,leaf}-idle.webp` | 3 | 694.300 | Trạng thái chờ trong battle hiện dùng chân dung tĩnh. Gỡ các mục idle khỏi manifest và cho `package-battle-clips.mjs` ngừng xuất chúng. Giữ master và logic tạo chân dung `-still.webp`, clip đánh, skill và ultimate. |
| `art/enemies/nature/battle/*-idle.webp` | 10 | 2.761.638 | PvE dùng sprite tĩnh và tải atlas `-attack.webp` khi quái đánh. Gỡ mục idle khỏi manifest và cho `package-woodland-clips.mjs` ngừng xuất atlas idle. Giữ sprite quái, sheet key pose và atlas đánh. |
| `art/enemies/nature/elderbloom-freed.webp` | 1 | 64.752 | Catalog và battle hiện trỏ đến `elderbloom-bound`. Kiểm tra thêm các điểm vào và cảnh sau khi thắng boss trước khi gỡ mục `freed` khỏi manifest. |
| `art/items/wild-drake-scale.svg` | 1 | 612 | Campaign Rewards và Inventory tạo URL cho bản `.webp`. Xác nhận SVG không được dùng bởi preview hoặc luồng hiển thị đồ khác. |
| **Tổng ứng viên lô đầu** | **16** | **3.745.706** | Khoảng 15,4% dung lượng thư mục art hiện tại nếu mọi kiểm tra đều đạt. |

`art/companions/shrine/auralis.webp` (108.782 byte) là trường hợp dùng ngoài runtime. Game tải `auralis-paw-retouch.webp`, còn `docs/previews/pets-roster.html` tham chiếu bản cũ. Chỉ gỡ bản cũ khỏi `public/` sau khi quyết định preview sẽ dùng ảnh hiện hành hay cần giữ bản minh họa lịch sử.

Các nhóm dễ bị liệt kê nhầm gồm `home/{portal,pets,practice,forge,arena}-v1*.webp` sinh URL từ ID landmark và `srcset`, atlas `companions/animated/` theo kích thước thực và DPR, icon trang bị theo catalog, sprite quái theo stage, SFX theo tên cue và nền `cute-crystal-island.webp` được Admin Dashboard import. Hai biến thể của một ảnh có thể cùng cần thiết dù mỗi thiết bị chỉ tải một bản.

## Rà toàn bộ danh mục trước khi xóa

1. Chốt baseline từ working tree dùng để triển khai. Ghi một dòng cho mỗi asset với đường dẫn, byte, trạng thái Git, nơi sử dụng hoặc nơi sinh ra nó, và quyết định giữ, gỡ, lưu trữ hoặc cần xác minh. Rà `public/art`, `public/audio`, `public/fonts`, `assets/source`, `docs/previews` và ảnh tài liệu ở các thư mục khác.
2. Dò TS/TSX, CSS, HTML, SVG, JSON, catalog trong `packages/game-core`, dữ liệu seed/fixture, đường dẫn API dùng cho tài khoản cũ, `assets/webp-assets.json`, script đóng gói, test và link trong docs. Mở rộng URL động theo danh sách ID, hậu tố `-small` và `srcset`, biến CSS, chuỗi atlas và cue SFX. Ghép từng output còn dùng với toàn bộ `source` hoặc `frames` cần để xuất lại.
3. Dùng Playwright ghi URL ảnh, font và audio thực tải khi qua các luồng Desktop và Mobile. Kiểm tra cả ảnh nền CSS, avatar hoặc fallback, trạng thái khóa, tính năng mở theo tiến trình, hiệu ứng, asset lazy-load và các loại kết quả Summon. Đối chiếu với danh sách đường dẫn đã dựng từ mã nguồn. Một file chỉ vào lô xóa sau khi đã loại trừ các cách sử dụng của nó, kể cả qua test, tài liệu hoặc công cụ đóng gói còn dùng.
4. Áp dụng theo danh sách chính xác đã duyệt, từng nhóm một. Cập nhật manifest, script xuất, link tài liệu và test ở cùng thay đổi với file được gỡ. Giữ các thay đổi đang có trong working tree và kiểm tra diff theo danh sách file đã chốt.

## Dọn ảnh gốc và preview để giảm dung lượng repo

| Nhóm rà tiếp | Dung lượng đã xác định | Hướng xử lý |
| --- | ---: | --- |
| 13 PNG atlas idle của battle | 14,14 MB | Là đầu vào của 13 bản WebP trong lô đầu. Sau khi dừng pipeline idle, xác minh khả năng tái tạo hoặc lưu trữ các atlas này. Giữ các sheet gốc và frame mà clip đánh, skill hoặc chân dung còn cần. |
| Sáu bản nền sảnh cũ | 20,20 MB | `arena-approach.png`, `arena-approach-{centered,joined,wide}.png` và `base-v{1,2}.png` chưa thấy làm đầu vào trực tiếp của manifest. Rà vai trò master và tài liệu rồi lưu trữ bản đã thay thế. `arena-approach-outlined.png` đang là đầu vào của `base-v4.webp`. |
| Ba bản PNG kỹ năng trùng byte | 7,86 MB | Ba cặp `pet-skills-v2.png`, `skill-poses-a.png`, `skill-poses-b.png` trùng SHA-256 giữa `assets/source/skills/` và `assets/source/runtime/art/skills/`. Chốt một bản chuẩn mỗi cặp sau khi đối chiếu pipeline. Các bản này hiện chưa được Git theo dõi, nên dọn chúng sẽ tránh tăng dung lượng khi commit sau. |
| Preview cũ và gói nguồn audio | Chờ chốt danh sách | Kiểm tra link từ README, hồ sơ đồ án, tài liệu, trang preview và script phối âm. Giữ ảnh đang được tham chiếu, source clip để tái tạo âm thanh và giấy phép. Gỡ bản sao hoặc lưu trữ preview lịch sử sau khi xác nhận mục đích. |

Có hai mức thực hiện. **Chỉ dọn `public/`** cho thay đổi nhỏ và giảm ngay dung lượng đóng gói. **Dọn `public/` rồi lưu trữ source và preview cũ** giảm thêm dung lượng checkout, đồng thời cần nơi lưu bền vững và kiểm tra khả năng lấy lại master. Đề xuất mức thứ hai theo hai đợt. Với master độc nhất, xác minh bản lưu bằng checksum và thử lấy lại trước khi bỏ khỏi cây hiện tại.

## Điều kiện hoàn tất khi triển khai

- Chạy `npm run assets:check` và `npm run build:ui`. Xuất lại nhóm đã sửa bằng pipeline hiện có trong bản làm việc kiểm tra để xác nhận build vẫn chạy từ source và các file đã gỡ không bị tạo lại. `assets:check` hiện kiểm tra định dạng và output của manifest; kiểm tra URL động thuộc phần test trình duyệt.
- Chạy các suite Playwright liên quan như `webp-assets`, `home-landmarks`, `home-animation`, `board`, `practice-playback`, `campaign-progression`, `starter-opening`, `equipment-sets`, `prism-shrine`, `skill-art`, `music` và `sfx`. Dùng database `_test` cho các luồng tài khoản cần server. Kiểm tra Desktop và Mobile với nhiều DPR, mở Bag/Forge/Pets, Practice, các trận Whispering Woods đến boss, Summon trứng/rương và màn đăng nhập Admin Dashboard. Xác nhận request asset trả đúng kiểu nội dung, giải mã được và giao diện vẫn hiện đúng ở cả hai bố cục.
- Báo riêng số file và byte giảm trong checkout, `public` và build output. Ghi riêng file đã theo dõi và file mới để thấy phần giảm hôm nay và phần tránh tăng về sau. Asset vốn không được tải sẽ không tạo mức giảm tương ứng cho mạng hay bộ nhớ texture khi chơi.
- Các commit cũ vẫn giữ blob sau khi gỡ file khỏi nhánh hiện tại. Việc giảm dung lượng clone gồm toàn bộ lịch sử cần một quyết định riêng về phối hợp và rewrite lịch sử Git.

