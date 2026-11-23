# Gemora: Shards of Fate

**Bắt đầu tại đây:** [Hướng dẫn chạy dự án trên Windows](docs/RUN_PROJECT.md) — cài đặt lần đầu, cấu hình database, chạy game/API/admin và xử lý lỗi thường gặp.

Monorepo cho Gemora: Shards of Fate. Hiện dự án đã có prototype UI cho màn chào
game, popup xác thực và Admin Dashboard. Backend đã có nền NestJS/Prisma và migration
tài khoản và API đăng ký/đăng nhập. Popup xác thực đã kết nối API email/Google,
khôi phục phiên khi tải lại và hỗ trợ đăng xuất, liên kết Google. Gameplay và Admin
vẫn chưa kết nối dữ liệu game thật.

[Hướng dẫn chạy API và cấu hình Google](docs/AUTH_SETUP.md) có các bước tạo OAuth client và thử đăng nhập trên localhost.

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
[Tài liệu bàn cờ và asset](docs/BOARD_ASSETS.md) ghi luật, thông số và cách kiểm tra.
Đây là trận luyện tập trên client, chưa lưu tiến trình hoặc cấp thưởng server.

Để vừa làm vừa học, đọc [hướng dẫn chi tiết cấu trúc và các file setup](docs/PROJECT_STRUCTURE.md).
Tài liệu giải thích từng file hiện có, các công cụ của client và ranh giới giữa các workspace.

[Hướng dẫn PostgreSQL và Prisma](docs/POSTGRESQL_PRISMA_GUIDE.md) giải thích vai trò
của database/ORM và cách cài trên Windows, cấu hình backend, tạo migration, seed
và kiểm tra kết nối. Đây là bài học tham khảo; schema và lệnh chạy thực tế nằm trong
hướng dẫn backend phía trên.

[Sơ đồ database hiện tại](docs/diagrams/index.html) thể hiện bốn bảng User,
PlayerProfile, AuthSession và AuthIdentity. [Bản giải thích và đánh giá database](docs/DATABASE_REVIEW.md)
mô tả từng trường, khóa và quan hệ. Bộ sơ đồ cũ đã được gỡ ngày 04/11/2026 để thiết kế lại.

[PRD của Gemora](docs/PRD.md) xác định mục tiêu, gameplay, phạm vi MVP,
yêu cầu hệ thống và tiêu chí nghiệm thu. Đây là đặc tả dự kiến, chưa phải các tính năng đã triển khai.

[GDD](docs/GDD.md) mô tả trải nghiệm, vòng lặp, luật chơi, tiến trình và định hướng
hình ảnh/âm thanh. [Tài liệu kiến trúc](docs/ARCHITECTURE.md) mô tả kiến trúc mục tiêu,
ranh giới module, luồng dữ liệu, bảo mật, kiểm thử và lộ trình triển khai từ skeleton hiện tại.

[Kế hoạch UI cơ bản](docs/UI_IMPLEMENTATION_PLAN.md) mô tả và ghi nhận prototype
màn chào game, popup đăng nhập/đăng ký với lựa chọn Google và Admin Dashboard.

CodeGraph đã được khởi tạo và lập chỉ mục mã nguồn hiện tại. Thư mục `.codegraph/`
là dữ liệu sinh tự động, đã được bỏ qua trong Git. Quy tắc ignore dùng chung nằm
ở `.gitignore` gốc; mã nguồn, assets, tài liệu và lockfile vẫn được giữ để chia sẻ.

```text
Gemora_Shards_of_Fate/
├── apps/
│   ├── game-client/       # Landing/auth, Home và bàn luyện tập 7×7
│   ├── game-server/       # NestJS, Prisma, migration auth và health API
│   └── admin-dashboard/   # React dashboard với dữ liệu mẫu
├── packages/
│   ├── shared-types/     # Hợp đồng API tài khoản trong src/auth.d.ts
│   └── game-core/        # Luật bàn cờ, chức năng quân, special và trận luyện tập
├── docs/
│   ├── GDD.md            # Thiết kế gameplay và phạm vi trải nghiệm MVP
│   ├── PRD.md            # Đặc tả sản phẩm và phạm vi MVP
│   ├── ARCHITECTURE.md   # Kiến trúc chi tiết và lộ trình triển khai
│   ├── UI_IMPLEMENTATION_PLAN.md # Đặc tả và trạng thái triển khai UI
│   └── PROJECT_STRUCTURE.md # Hướng dẫn cấu trúc và setup
├── .editorconfig
├── .gitignore
├── package.json
└── README.md
```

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
