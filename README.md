# Gemora: Shards of Fate

Gemora là game nhập vai Match-3 trên trình duyệt. Bạn lập đội rồng, ghép ngọc để chiến đấu theo lượt và vượt các thử thách PvE. Giữa các trận, bạn có thể vào phòng tập và tùy chỉnh trang bị cho từng rồng.

[Hướng dẫn chạy dự án trên Windows](docs/RUN_PROJECT.md)

## Video demo và ảnh trong game

[Xem video demo Gemora trên YouTube](https://www.youtube.com/watch?v=V00gAa_V7xw)

### Chiến đấu Match-3

Ghép ngọc trên bàn 7×7 để tấn công, hồi máu, tạo giáp và tích năng lượng cho kỹ năng. Trong ảnh, rồng Gem đối đầu Sprout Drake ở Whispering Woods.

![Rồng Gem đấu Sprout Drake với bàn Match-3 7×7 ở giữa](docs/previews/campaign/match-3-battle-desktop.webp)

| Khám phá thế giới | Xây dựng đội rồng |
| --- | --- |
| **Sảnh chính**<br>Vào khu phiêu lưu PvE, phòng luyện tập và lò rèn. | **Hồ sơ rồng**<br>Xem chỉ số, kỹ năng và ba ô trang bị của từng rồng. |
| [![Sảnh đảo nổi với cổng PvE, phòng tập và lò rèn](docs/previews/home/lobby-desktop.webp)](docs/previews/home/lobby-desktop.webp) | [![Hồ sơ rồng Gem với chỉ số, kỹ năng và trang bị](docs/previews/home/pet-profile-desktop.webp)](docs/previews/home/pet-profile-desktop.webp) |
| **Whispering Woods**<br>Chọn thử thách trên bản đồ PvE đầu tiên. | **Prism Shrine**<br>Triệu hồi rồng và nhận trang bị cho đội hình. |
| [![Bản đồ Whispering Woods với 10 thử thách](docs/previews/campaign/whispering-woods-desktop.webp)](docs/previews/campaign/whispering-woods-desktop.webp) | [![Màn hình triệu hồi Prism Shrine với rồng Leafwing](docs/previews/home/prism-shrine-desktop.webp)](docs/previews/home/prism-shrine-desktop.webp) |

*Ảnh chụp từ giao diện game ở chế độ demo.*

## Tài liệu kỹ thuật

[Hướng dẫn chạy API và cấu hình Google](docs/backend/AUTH_SETUP.md) có các bước tạo OAuth client và thử đăng nhập trên localhost.

[Hướng dẫn chạy backend và đồng bộ database](apps/game-server/README.md) là hướng dẫn
áp dụng cho mã hiện tại: tạo database local, cấu hình .env, chạy migration và kiểm tra kết nối.

[Kế hoạch đăng ký/đăng nhập email và Google](tasks/prd-player-auth-email-google.md)
đặt phạm vi auth tiếp theo: hai cách đăng nhập, liên kết tài khoản và phiên độc lập trên Chrome/Brave.

**Cập nhật 17/11/2026:** Đã có bộ Ấn Chiến mới và bàn luyện tập 7×7 tại
`/practice` (hoặc Home → Practice). Kiếm gây sát thương, tim hồi HP, khiên tạo
giáp hấp thụ, sét nạp mana, vuốt rồng tích Nộ. Có Charge, Burst và Prism.
UI sân đấu đặt pet bên trái, board giữa, người rơm bên phải. Có chọn 1–3 pet,
người rơm hạng I–III bất tử và không phản công; luyện tập không giới hạn lượt.
Pet có animation, hiệu ứng trúng đòn và nút đổi pet ra sân giữ HP/mana riêng.
UI sân luyện dùng English, giữ nguyên màu khi animation chạy. Thanh skill gọn gồm
skill thường và Ultimate (100 Rage, mạnh gấp đôi, không tốn mana). Sau đổi pet phải
chờ 3 lượt ghép hợp lệ; có checkbox bật/tắt cooldown ngay trong phòng tập.
Chạy `npm.cmd run dev:game`, mở `http://localhost:8080/practice`.
[Tài liệu bàn cờ và asset](docs/art/BOARD_ASSETS.md) ghi luật, thông số và cách kiểm tra.
Đây là trận luyện tập trên client, chưa lưu tiến trình hoặc cấp thưởng server.

Để vừa làm vừa học, đọc [hướng dẫn chi tiết cấu trúc và các file setup](docs/PROJECT_STRUCTURE.md).
Tài liệu giải thích từng file hiện có, các công cụ của client và ranh giới giữa các workspace.

[Hướng dẫn PostgreSQL và Prisma](docs/backend/POSTGRESQL_PRISMA_GUIDE.md) giải thích vai trò
của database/ORM và cách cài trên Windows, cấu hình backend, tạo migration, seed
và kiểm tra kết nối. Đây là bài học tham khảo; schema và lệnh chạy thực tế nằm trong
hướng dẫn backend phía trên.

[Sơ đồ database hiện tại](docs/diagrams/index.html) thể hiện bốn bảng User,
PlayerProfile, AuthSession và AuthIdentity. [Bản giải thích và đánh giá database](docs/backend/DATABASE_REVIEW.md)
mô tả từng trường, khóa và quan hệ. Bộ sơ đồ cũ đã được gỡ ngày 04/11/2026 để thiết kế lại.

[PRD của Gemora](docs/gameplay/PRD.md) xác định mục tiêu, gameplay, phạm vi MVP,
yêu cầu hệ thống và tiêu chí nghiệm thu. Đây là đặc tả dự kiến, chưa phải các tính năng đã triển khai.

[GDD](docs/gameplay/GDD.md) mô tả trải nghiệm, vòng lặp, luật chơi, tiến trình và định hướng
hình ảnh/âm thanh. [Tài liệu kiến trúc](docs/architecture/ARCHITECTURE.md) mô tả kiến trúc mục tiêu,
ranh giới module, luồng dữ liệu, bảo mật, kiểm thử và lộ trình triển khai từ skeleton hiện tại.

[Kế hoạch UI cơ bản](docs/client/UI_IMPLEMENTATION_PLAN.md) mô tả và ghi nhận prototype
màn chào game, popup đăng nhập/đăng ký với lựa chọn Google và Admin Dashboard.

CodeGraph đã được khởi tạo và lập chỉ mục mã nguồn hiện tại. Thư mục `.codegraph/`
là dữ liệu sinh tự động, đã được bỏ qua trong Git. Quy tắc ignore dùng chung nằm
ở `.gitignore` gốc; mã nguồn, assets, tài liệu và lockfile vẫn được giữ để chia sẻ.

| Thư mục | Trách nhiệm |
| --- | --- |
| `apps/game-client/` | Giao diện game, bản đồ, đội hình và trận đấu DOM/PixiJS |
| `apps/game-server/` | API NestJS, auth, dữ liệu người chơi và Prisma |
| `apps/admin-dashboard/` | Giao diện quản trị, panel và trạng thái dịch vụ |
| `packages/game-core/` | Luật bàn, chiến đấu, pet, campaign và AI |
| `packages/shared-types/` | Hợp đồng API dùng chung |
| `docs/` | Tài liệu theo gameplay, client, backend, admin, art và hồ sơ đồ án |
| `assets/source/` | Master ảnh và frame nguồn |
| `scripts/` | Công cụ đóng gói và kiểm tra asset |

`package.json` ở gốc khai báo npm workspaces và các lệnh chạy/build UI. Dependency
được khóa trong `package-lock.json`. Game client dùng Vite/TypeScript và giữ PixiJS
cho gameplay sau; Admin Dashboard dùng React/TypeScript/Vite.

```powershell
npm.cmd run dev:game
npm.cmd run dev:admin
npm.cmd run build:ui
```

## Vai trò các thư mục

- `apps/game-client`: hiển thị game, nhận thao tác người chơi, giao tiếp server.
- `apps/game-server`: xử lý kết nối và quyết định trạng thái/kết quả game.
- `apps/admin-dashboard`: giao diện quản trị khi có nhu cầu vận hành cụ thể.
- `packages/shared-types`: kiểu dữ liệu và hợp đồng giao tiếp dùng chung.
- `packages/game-core`: logic game thuần, độc lập với giao diện, mạng và database.
- `docs`: GDD, quyết định thiết kế và tài liệu dự án.

Hướng tổ chức dự kiến: các app dùng packages qua tên `@gemora/...`; packages không
phụ thuộc ngược vào apps. Game client và backend dùng hợp đồng tài khoản từ
`@gemora/shared-types`. Mã dùng chung với client không chứa secrets hoặc dữ liệu server cần giữ kín.

Chỉ thêm thư mục tính năng khi có nhu cầu từ GDD. Chọn database, cơ chế realtime,
đăng nhập và mô hình triển khai sau khi rõ vòng lặp gameplay và quy mô multiplayer.
