# Kế hoạch backend cho Bag, Forge và vật phẩm dùng trên pet

Ngày rà soát 04/12/2026. Phạm vi kiểm tra gồm mã đang có trong workspace, SQL migration và một snapshot chỉ đọc của PostgreSQL `gemora_dev`. Các endpoint ở phần kế hoạch là đề xuất.

## Tình trạng triển khai

Giai đoạn 1–3 đã được triển khai. Bag/Forge đọc `GET /players/me/inventory` với RepeatableRead. Gacha/shop/thư dùng chung đường cấp trang bị. Hai API feed/ascend dùng khóa hồ sơ và biên nhận chống tiêu lặp. Migration `20261204000400_pet_growth` thêm EXP/trần cấp, backfill trần theo level cũ. Luật tăng cấp dùng chung tại `packages/game-core/src/pets/growth.ts`, tăng mỗi cấp 20 HP và 3 ATK theo bản preview, áp vào snapshot trận trên server.

Danh mục số sao đã tách khỏi pool banner đang hoạt động. Bộ ba trang bị vẫn ở phần đề xuất riêng bên dưới.

## Kết quả rà soát

| Thành phần | Hiện trạng | Quyết định đề xuất |
| --- | --- | --- |
| Danh mục | DB có 15 mã item, trong đó 5 mã có `EquipmentDefinition`. `MEMORY_SHARD` hiện mang tên Dragon Seal. | Dùng tiếp các mã đã lưu để bảo toàn lịch sử và số dư. |
| Trang bị | `OwnedEquipment.id` đại diện cho một bản cụ thể. DB kiểm tra cấp 0–9, cặp pet/slot cùng có hoặc cùng trống, vị trí 1–3, FK tới pet cùng chủ và unique theo pet/slot. | Đếm ô Equipment bằng số bản chưa đeo. Cho phép đổi hai món khi kho đầy nếu số ô sử dụng không tăng. |
| Vật phẩm | `InventoryStack` có khóa chính theo người chơi và mã item, số lượng không âm. Ví vàng nằm ở `PlayerWallet`. | Đếm ô Items theo số stack dương. Có thể cộng vào stack đang có khi tab đủ 30 ô. |
| Ghi giao dịch | Gacha, Forge, shop, điểm danh và thư đã ghi qua transaction. Các thao tác thay đổi kho dùng khóa trên hồ sơ. Gacha ×10 kiểm tra trước 10 ô Equipment, Forge dùng ID bản trang bị và cấp hiện tại để xử lý retry. | Giữ nguyên luồng đang chạy và hợp đồng API của Pets. Tập trung vào đường đọc và việc dùng vật phẩm còn thiếu. |
| Hiển thị và cấp trang bị | Bag đọc song song `home` và `equipment`. Gacha, shop, thư có các nhánh riêng tạo bản trang bị. `InventoryStack.itemCode` cũng có thể trỏ tới mã trang bị theo schema. Số sao hiện tra từ danh sách đồ của banner. | Hai lần đọc có thể thấy hai thời điểm nếu Forge vừa commit. Gom đọc theo snapshot. Gom quy tắc cấp đồ để nguồn thưởng mới không ghi nhầm loại. Đưa số sao sang danh mục trang bị dùng chung khi mở rộng pool. |
| Vật phẩm nuôi pet | Shop đã bán 3 EXP Berry và 3 Ascension Crystal. `OwnedPet` có level, chưa có EXP và trần cấp đã mở. Màn Pets tài khoản thật chưa nối thao tác tiêu Berry/Crystal. | Đây là phần cần migration nếu muốn dùng được sáu vật phẩm trên tài khoản thật. |

Kiểm tra trực tiếp thấy 13/13 tên migration khớp giữa repo và DB, 0 hồ sơ vượt 30 ô ở mỗi tab, 0 stack dương mang mã trang bị và 0 bản trang bị có cấp ngoài 0–9. Đây là kết quả tại thời điểm kiểm tra. Giới hạn 30 là quy tắc tổng hợp do server thực thi khi giữ khóa hồ sơ. Mỗi ô trống trên giao diện không cần một dòng trong DB.

## Giai đoạn 1 · API đọc kho cho UI hiện tại

Ước tính 0,5–1 ngày. Có thể triển khai ngay trên schema hiện tại.

1. Thêm `GET /api/v1/players/me/inventory` vào module Players, dùng session hiện có. Trả về `equipment` gồm `capacity`, `used` và danh sách bản sở hữu, cùng `items` gồm `capacity`, `used` và các stack dương. Trang bị trả cả bản đang đeo vì Forge Enhance cần chúng, còn `used` chỉ tính bản chưa đeo. Mỗi bản có ID, mã, tên, sao, cấp, pet/slot, bonus gốc và bonus thực. Mỗi stack có mã, tên, số lượng. Giữ icon ở client.
2. Đọc trong một transaction có snapshot nhất quán, ví dụ Prisma `RepeatableRead`. Tái dùng truy vấn trang bị hiện có và tách phần đọc stack khỏi `economySnapshot`. Giữ việc cấp starter gear cho hồ sơ cũ tại luồng khởi tạo hiện hành. Endpoint mới chỉ đọc và không cần tải lịch điểm danh, pity hoặc roster.
3. Nối `inventoryActions().load` của Bag và Forge vào API mới. Sau nâng cấp, phân giải hoặc trở lại từ Pets, đọc lại kho. Giữ các cập nhật ví và roster tại luồng sở hữu chúng. Kiểm tra mở Forge từ chính món đang đeo, quay lại Pets, mất mạng sau ghi thành công và bấm thử lại.

## Giai đoạn 2 · Thống nhất quy tắc ghi và kiểm tra cạnh tranh

Ước tính 0,5–1 ngày. Tận dụng transaction, khóa hồ sơ và biên nhận sẵn có.

- Dùng chung thao tác cấp bản trang bị cho gacha, shop và thư. Kiểm tra mã và số chỗ còn lại, tạo đúng số ID, ghi đúng tổng thay đổi vào sổ giao dịch. Giữ biên nhận theo từng lượt quay trong `SummonPull`. Starter gear tiếp tục dùng dấu cấp một lần của nó.
- Tách rõ đường cộng/trừ stack với đường tạo bản trang bị. Kiểm tra danh mục khi thêm mã để món ngoài banner vẫn có độ hiếm và giá trị phân giải đúng. Duy trì vảy rồng là phần thưởng PvE.
- Nghiệm thu trên DB kiểm thử riêng với hai kết nối thật. Ở 29/30 ô, hai yêu cầu cùng nhận một món chỉ có một yêu cầu làm tăng kho. Ở 30/30, tháo đồ bị chặn, đổi một món lấy một món vẫn được. Thiếu ô cho ×10 giữ nguyên trứng, pity, lịch sử. Khi Items đầy, vật phẩm cùng mã vẫn cộng, loại mới bị từ chối. Thư nhiều quà hoặc Forge tạo stack đá mới phải thành công toàn bộ hoặc hoàn tác toàn bộ. Gửi lại request đã commit trả cùng kết quả.

## Giai đoạn 3 · Dùng Berry và Crystal trên tài khoản thật

Ước tính 1–2 ngày sau khi duyệt migration. Có thể giao Bag sau giai đoạn 1–2.

- Bổ sung `OwnedPet.exp` và `OwnedPet.levelCap`, cùng loại giao dịch tiêu vật phẩm cho pet. EXP là phần tích lũy còn lại theo quy tắc tăng cấp. Ràng buộc EXP không âm, cap thuộc 30/40/50/60 và level nằm trong 1..cap. Khi chuyển dữ liệu cũ, giữ level, gán EXP ban đầu 0 và chọn cap nhỏ nhất đủ chứa level. Kiểm tra riêng mọi level ngoài phạm vi trước khi áp constraint.
- Chuyển luật báo giá và tăng cấp từ `pet-growth-preview.ts` vào game-core, dùng chung cho server và preview. Ba Berry cho 100/500/2.000 EXP. Crystal tương ứng mở trần 30→40, 40→50, 50→60. Kiểm tra EXP dư khi vừa chạm trần và khi đạt cấp tối đa.
- Đề xuất hai thao tác `POST /api/v1/players/me/pets/:species/feed` và `POST /api/v1/players/me/pets/:species/ascend`. Feed nhận số lượng từng Berry và request key. Ascend nhận trần cấp dự kiến và request key. Server xác minh đúng pet sở hữu, lượng tồn, trạng thái đạt trần và vật liệu hợp lệ. Trừ vật phẩm, cập nhật pet, ghi biên nhận trong cùng transaction. Retry dùng lại khóa và kiểm tra tham số khớp. Client đọc lại trạng thái mới sau thành công hoặc xung đột.
- Đồng bộ level/EXP/cap ở roster và Pets. Nếu áp dụng bonus theo cấp của bản preview, chốt công thức trong game-core, tính trên server khi tạo battle ticket và dùng snapshot của trận cho replay. Nghiệm thu từ mua ở Shop → thấy trong Items → dùng cho đúng pet → F5 → vào trận. Hai tab dùng quả cuối cùng không được cộng EXP hai lần.

## Khi đưa bộ ba trang bị vào game

Đề xuất duyệt migration riêng cho set khi chốt danh mục thật. Có thể thêm `EquipmentSet`, liên kết bộ và loại mảnh trên `EquipmentDefinition`; cấp +0…+9 vẫn nằm trên từng `OwnedEquipment`. Giữ 5 món cũ hợp lệ khi chưa gắn bộ. Chỉ kích hiệu ứng cho cùng một pet đeo đủ ba mảnh khác loại của cùng bộ 4★ hoặc 5★. Kiểm thử đổi đồ và snapshot trận trước khi mở pool mới. Phần này độc lập với hai tab 30 ô.

## Điểm đối chiếu trong repo

- [Schema Prisma](../../apps/game-server/prisma/schema.prisma) và [SQL migration](../../apps/game-server/prisma/migrations/)
- [Trang bị](../../apps/game-server/src/players/equipment.ts), [giao dịch tài sản](../../apps/game-server/src/players/economy.ts) và [điều phối Players](../../apps/game-server/src/players/players.module.ts)
- [Bag và Forge](../../apps/game-client/src/home/inventory.ts), [nối API trong sảnh](../../apps/game-client/src/app/player-screen.ts) và [luật nuôi pet bản demo](../../apps/game-client/src/team/pet-growth-preview.ts)
- [Danh mục Shop](../../packages/game-core/src/shop.ts), [luật kinh tế](../../packages/game-core/src/economy.ts) và [kiểm thử DB](../../apps/game-server/test/database.integration.test.ts)
