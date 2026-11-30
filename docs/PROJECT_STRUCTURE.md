# Cấu trúc Gemora và cách chọn vị trí cho file

Cập nhật ngày 30/11/2026. Tài liệu này mô tả vị trí mã nguồn hiện tại. Các kế hoạch trong thư mục chủ đề ghi nhận thiết kế ở thời điểm soạn thảo.

## Tìm theo phần cần sửa

| Công việc | Vị trí |
| --- | --- |
| Chọn route và khởi động client | `apps/game-client/src/bootstrap.ts` |
| Đăng nhập, phiên và màn chào | `apps/game-client/src/main.ts`, `src/auth/` |
| Điều phối tạo nhân vật, sảnh và bản đồ | `apps/game-client/src/app/player-screen.ts` |
| Icon, theme và bố cục các màn ngoài trận | `apps/game-client/src/app/` |
| Tạo nhân vật, avatar | `apps/game-client/src/onboarding/` |
| Công trình, chuyển động đảo, thư và dịch vụ sảnh | `apps/game-client/src/home/` |
| Popup đội hình, chỉ số, trang bị | `apps/game-client/src/team/` |
| Hướng dẫn hệ | `apps/game-client/src/guide/` |
| Bản đồ, chọn màn, tải đội hình để vào PvE | `apps/game-client/src/campaign/` |
| Màn trận đấu chung, khóa input và vòng đời | `apps/game-client/src/battle/` |
| Phát chuỗi frame và payout | `apps/game-client/src/battle/battle-presenter.ts` |
| Vòng đời màn đã đăng nhập | `apps/game-client/src/app/game-manager.ts` |
| Renderer DOM và PixiJS | `apps/game-client/src/battle/rendering/` |
| Hiệu ứng chiến đấu, clip và hình pet | `apps/game-client/src/battle/effects/` |
| HUD, đồng hồ, đổi pet, Victory | `apps/game-client/src/battle/ui/` |
| Gọi API phía client | `apps/game-client/src/api/` |
| Điều phối lượt, refill, cascade và trả snapshot | `packages/game-core/src/battle/` |
| Kiểu ngọc, tìm cụm ghép, tìm nước đi hợp lệ | `packages/game-core/src/board/` |
| Tương khắc và sát thương nguyên tố | `packages/game-core/src/combat/` |
| Danh mục pet, chỉ số và kỹ năng | `packages/game-core/src/pets/` |
| Thiết lập và chỉ số đo của phòng tập | `packages/game-core/src/practice/` |
| Màn PvE và kiểm chứng nhật ký trận | `packages/game-core/src/campaign/` |
| Đánh giá, mô phỏng và chiến lược AI | `packages/game-core/src/ai/` |
| Hợp đồng API dùng chung | `packages/shared-types/src/` |
| Auth, người chơi, quản trị và Prisma | `apps/game-server/src/auth/`, `players/`, `admin/`, `database/` |
| Swagger, DTO và xử lý lỗi API | `apps/game-server/src/api/` |
| Schema và lịch sử migration | `apps/game-server/prisma/` |
| Đăng nhập quản trị | `apps/admin-dashboard/src/auth/` |
| Các trang quản trị | `apps/admin-dashboard/src/pages/` |
| Panel chi tiết và chỉnh sửa quản trị | `apps/admin-dashboard/src/panels/` |
| Thành phần giao diện quản trị dùng chung | `apps/admin-dashboard/src/components/` |
| Trạng thái dịch vụ | `apps/admin-dashboard/src/service-status/` |

`player-screen.ts` sở hữu trạng thái màn ngoài trận, các request và hàm hủy khi rời màn. `onboarding/create-player.ts` dựng markup của form. Màn trận đấu dùng chung cho `/practice` và PvE, cấu hình từng chế độ nằm ở điểm khởi tạo. Renderer và animation nhận snapshot từ core, vòng đời và khóa thao tác thuộc `battle-controller.ts`.

Trong game-core, `board/rules.ts` truy vấn bàn thuần, `battle/battle.ts` sở hữu RNG và chuyển lượt. Các module dùng chung kiểu trạng thái trong `battle/types.ts`. AI dùng cùng luật mô phỏng với người chơi. Khi sửa luật, kiểm tra cả phát lại trận trên server.

## Tài liệu và tài nguyên

| Thư mục | Nội dung |
| --- | --- |
| `docs/gameplay/` | GDD, PRD, cốt truyện, luật Match-3, pet, gacha |
| `docs/client/` | Kế hoạch màn hình, map và luồng UI |
| `docs/backend/` | API, auth, database và hướng dẫn Prisma |
| `docs/admin/` | Kế hoạch vận hành và quản trị |
| `docs/art/` | Asset, animation và quy trình WebP |
| `docs/architecture/` | Thiết kế kiến trúc, [pattern đang dùng và đề xuất Game Manager](architecture/GAME_LIFECYCLE.md) |
| `docs/diagrams/` | Sơ đồ database và công cụ dựng sơ đồ |
| `docs/previews/` | Ảnh, video và prototype theo tính năng |
| `docs/graduation/` | Hồ sơ đồ án và yêu cầu của trường |
| `assets/source/` | Bản gốc, frame và master để xuất lại |
| `apps/game-client/public/art/` | Ảnh WebP runtime và icon vector |
| `assets/webp-assets.json` | Manifest của quy trình xuất ảnh |
| `scripts/` | Công cụ đóng gói và kiểm tra asset |
| `tasks/` | Đặc tả công việc |

Hướng dẫn chạy nằm ở [RUN_PROJECT.md](RUN_PROJECT.md). Luật ghép hiện tại nằm ở [MATCH_RULES.md](gameplay/MATCH_RULES.md). Hướng dẫn WebP nằm ở [WEBP_ASSETS.md](art/WEBP_ASSETS.md).

## Quy tắc thêm hoặc chuyển file

- Xác định tính năng sở hữu file trước khi tạo. Đặt logic, kiểu riêng và CSS cạnh tính năng đó.
- Dùng các thư mục hiện có. Tạo thư mục mới khi có trách nhiệm riêng rõ ràng và những file liên quan cần đặt cùng nhau.
- Đưa phần dùng chung về ranh giới nhỏ nhất chứa các nơi sử dụng. Giữ luật gameplay trong core và truy cập database trong server.
- Đặt tên theo vai trò đang chạy. Các tên `preview` hoặc `demo` dành cho công cụ thử nghiệm có chủ đích.
- Khi chuyển file, cập nhật static import, dynamic import, CSS URL, package exports, test và liên kết tài liệu. Kiểm tra thứ tự CSS vì theme và CSS màn hình có thể ghi đè nhau.
- Các entry công khai `@gemora/game-core`, `/opening` và `/catalog` đi qua file xuất API ở `src/`. Đây là điểm vào cho client, server và người dùng package. Khi tách module, duy trì các export mà caller đang sử dụng.
- Khi đổi vị trí ảnh, thực hiện quy trình asset trong `AGENTS.md`, đối chiếu manifest và mọi URL động.
- Cập nhật bảng tra cứu này khi thêm tính năng hoặc thay đổi trách nhiệm thư mục.

## Kiểm tra sau khi sắp xếp

Chạy `npm run build:ui`, `npm run build:server`, `npm run test -w @gemora/game-core` và `npm run test:docs`. Chạy `npm run test:browser -w @gemora/game-client` cho các luồng giao diện. Test cần database dùng biến `TEST_DATABASE_URL` trỏ tới database riêng có hậu tố `_test`, theo cấu hình hiện có của dự án.
