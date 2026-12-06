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
| Chọn sự kiện, danh sách và nội dung sự kiện | `apps/game-client/src/home/events.ts`, `events.css` |
| Lịch điểm danh, số trứng và vàng | `apps/game-client/src/home/check-in.ts`, `reward-card.ts`, `check-in-progress.ts`, `check-in.css` |
| Bag, Forge enhancement, dismantling and PvE catalyst drops | `apps/game-client/src/home/inventory.ts`, `inventory.css`; bag limits in `packages/game-core/src/economy.ts`, transactional grants in `apps/game-server/src/players/economy.ts`. |
| Dragon Seal exchange, Forge supplies and pet EXP berry values | Catalog and bundle amounts in `packages/game-core/src/shop.ts`, storefront in `apps/game-client/src/home/home-shop.ts`, account purchases in `apps/game-server/src/players/economy.ts`. |
| Shared claimed stamp for reward cards | `apps/game-client/src/app/claimed-stamp-overlay.ts`, `claimed-stamp-overlay.css` |
| Lobby resource counters and check-in reward flights | `apps/game-client/src/home/reward-wallet.ts`, `reward-wallet.css` |
| Cài đặt chuyển động và Show FPS | `apps/game-client/src/app/display-settings.ts` |
| Đo nhịp khung hình trình duyệt ở sảnh và trong trận | `apps/game-client/src/app/frame-rate.ts`, nhãn trận đấu trong `src/battle/battle-screen.ts` |
| FPS của lần ghép gần nhất | `apps/game-client/src/battle/rendering/board-frame-rate.ts` |
| Định mức gacha và quà bảy ngày | `packages/game-core/src/economy.ts` (`@gemora/game-core/economy`) |
| Prism Shrine, lịch sử và hiệu ứng mở thưởng | Trong `apps/game-client/src/home/`, `prism-shrine.ts` điều khiển giao diện, `shrine-summons.ts` nối API tài khoản và cung cấp chế độ quay thử, `shrine-history.ts` hiển thị từng đợt quay, `shrine-reveal.ts` phát hiệu ứng từ kết quả đã nhận. Server ghi thưởng và đọc lịch sử theo hồ sơ trong `apps/game-server/src/players/economy.ts`. |
| Icon vật phẩm chibi | Bản cắt PNG ở `assets/source/items/chibi/`, ảnh WebP của client ở `apps/game-client/public/art/items/`. |
| Ngày điểm danh và giao dịch phát, tiêu tài sản | `apps/game-server/src/players/check-in.ts`, `economy.ts` |
| Bố cục sảnh PC, vị trí công trình trên nền quảng trường | `apps/game-client/src/home/home-panorama-pc.css` |
| Pets, formation and equipment | `apps/game-client/src/team/home-team.ts` controls navigation, `pet-profile.ts` renders profiles, and `equipment-picker.ts` confirms each slot independently. Demo EXP is isolated in `pet-growth-preview.ts` and `level-picker.ts`. |
| Hướng dẫn hệ | `apps/game-client/src/guide/` |
| Bản đồ, chọn màn, tải đội hình để vào PvE | `apps/game-client/src/campaign/` |
| Màn trận đấu chung, khóa input và vòng đời | `apps/game-client/src/battle/` |
| Phát chuỗi frame và payout | `apps/game-client/src/battle/battle-presenter.ts` |
| Vòng đời màn đã đăng nhập | `apps/game-client/src/app/game-manager.ts` |
| Renderer DOM và PixiJS | `apps/game-client/src/battle/rendering/` |
| Hiệu ứng chiến đấu, clip và hình pet | `apps/game-client/src/battle/effects/` |
| HUD, đồng hồ, đổi pet, Victory và menu Pause PvE | `apps/game-client/src/battle/ui/` |
| Gọi API phía client | `apps/game-client/src/api/` |
| Điều phối lượt, refill, cascade và trả snapshot | `packages/game-core/src/battle/` |
| Kiểu ngọc, tìm cụm ghép, tìm nước đi hợp lệ | `packages/game-core/src/board/` |
| Tương khắc và sát thương nguyên tố | `packages/game-core/src/combat/` |
| Danh mục pet, chỉ số và kỹ năng | `packages/game-core/src/pets/` |
| Thiết lập và chỉ số đo của phòng tập | `packages/game-core/src/practice/` |
| Màn PvE và kiểm chứng nhật ký trận | `packages/game-core/src/campaign/` |
| Phần thưởng Whispering Woods | Luật và tỷ lệ trong `packages/game-core/src/campaign/rewards.ts`, tiến trình và biên nhận trong `apps/game-server/src/players/campaign-rewards.ts`, hiển thị trong `apps/game-client/src/campaign/campaign-rewards.ts`. Xem [bảng phần thưởng](gameplay/NATURE_MAP_REWARDS_PLAN.md). |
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
| Hợp đồng dữ liệu tra cứu người chơi | `packages/shared-types/src/admin-players.d.ts`, tái xuất từ `apps/game-server/src/admin/player-contracts.ts` |
| API tra cứu và hồ sơ chỉ đọc | `apps/game-server/src/admin/admin-players.service.ts`, `admin-players.schemas.ts` |
| Điều hướng admin bằng URL | `apps/admin-dashboard/src/navigation.ts` |
| Danh sách và hồ sơ người chơi trên admin | `apps/admin-dashboard/src/pages/PlayersPage.tsx`, `players-api.ts`, `players.css` và `src/panels/PlayerProfilePanel.tsx` |
| Dữ liệu mẫu kiểm thử quản trị | `apps/game-server/test/admin-player-fixtures.ts`, `apps/game-server/scripts/prepare-admin-players.ts` |

`player-screen.ts` sở hữu trạng thái màn ngoài trận, các request và hàm hủy khi rời màn. `onboarding/create-player.ts` dựng markup của form. Màn trận đấu dùng chung cho `/practice` và PvE, cấu hình từng chế độ nằm ở điểm khởi tạo. Renderer và animation nhận snapshot từ core, vòng đời và khóa thao tác thuộc `battle-controller.ts`.

Trong game-core, `board/rules.ts` truy vấn bàn thuần, `battle/battle.ts` sở hữu RNG và chuyển lượt. Các module dùng chung kiểu trạng thái trong `battle/types.ts`. AI dùng cùng luật mô phỏng với người chơi. Khi sửa luật, kiểm tra cả phát lại trận trên server.

## Tài liệu và tài nguyên

| Thư mục | Nội dung |
| --- | --- |
| `docs/gameplay/` | GDD, PRD, cốt truyện, luật Match-3, pet, gacha và [cân bằng trang bị](gameplay/EQUIPMENT_STATS_AND_SET_BALANCE_PLAN.md) |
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

## Inventory and pet growth

- Bag snapshots and item consumption endpoints belong to `apps/game-server/src/players/players.module.ts`, with transactional grants in `economy.ts`.
- Pet base stats belong to `packages/game-core/src/pets/catalog.ts`. `stats.ts` builds combat stats by applying the level curve from `growth.ts` before equipment bonuses. Shared EXP and ascension rules also live in `growth.ts`. Client preview persistence belongs to `apps/game-client/src/team/pet-growth-preview.ts`.
- Delivery scope is recorded in [the inventory backend plan](backend/INVENTORY_BACKEND_PLAN.md).
