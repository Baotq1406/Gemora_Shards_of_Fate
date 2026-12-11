# Prism Shrine v6 · Trang bị theo bộ

**Đã triển khai ngày 12/12/2026 trên DB phát triển cục bộ.** Mở đồng thời 39 mảnh, áp dụng phương án A theo bảng chuyển đổi bên dưới. Số liệu v5 là mốc trước chuyển đổi. Môi trường khác cần sao lưu và áp dụng [migration v6](../../apps/game-server/prisma/migrations/20261212000100_shrine_v6_gear/migration.sql) cùng bản phát hành.

## Kết quả triển khai

- [Danh sách v6](../../packages/game-core/src/equipment/shrine.ts) quy định bộ được mở, ánh xạ thay thế và quà tân thủ. Server, demo, bảng Rates và Shop đọc chung danh mục. Shop cho chọn 12 món 4★ giá 60 Long Ấn mỗi món và 9 món 5★ giá 150. Giữ giá cũ theo sao, chưa điều chỉnh theo tốc độ tích lũy Long Ấn.
- Vào **Summon → Rates → Individual reward chances** rồi mở tên bộ để xem ba mảnh và điều kiện kích hoạt. Trong **Shop → Seal Exchange → Equipment**, chọn đúng mảnh muốn đổi.
- DB cục bộ đã áp dụng 17 migration. Đã đối chiếu 19 ID trang bị của hai hồ sơ với bảng chuyển đổi. Giữ nguyên 6 vị trí đang đeo, một cấp +2, 280 kết quả quay, sổ giao dịch, ví, các chồng vật phẩm, bản ghi mở trận và bộ đếm bảo hiểm.
- Đồ cũ chỉ còn trong định nghĩa phục vụ lịch sử. Thư chưa nhận và kho demo cũ hiển thị món thay thế. Lịch sử cũ vẫn đọc đúng mã đã nhận. Khi chạy lại triển khai, không phát lại quà tân thủ.
- Tạm dừng tác vụ cấp đồ từ server cũ trước khi chuyển môi trường. Chạy `npm run db:migrate:apply -w @gemora/game-server` và dùng bản client, server cùng phiên bản. Nếu phải hoàn tác, tra cứu theo ID từ bản sao trước chuyển đổi. Không đổi ngược tất cả bản cùng mã vì có thể lẫn trang bị mới.

## Phân tích trước triển khai

### Vì sao v5 có ảnh nhưng quay không ra?

Trong [economy.ts](../../packages/game-core/src/economy.ts), `drawShrineReward` chọn sao, chọn rồng hoặc trang bị rồi chọn một mã từ `shrineEquipment[stars]`. Ở v5 danh sách này chỉ có năm món lẻ. Duyệt các nhánh ra trang bị của lượt thường xác nhận chỉ có năm kết quả khả dụng. Server, chế độ quay thử và bảng Rates cùng dùng cấu hình đó. Thêm ảnh hay chạy lại seed sẽ không mở thêm phần thưởng.

[Danh mục trang bị](../../packages/game-core/src/equipment/catalog.ts) và DB khớp cả 44 mã về tên, chỉ số gốc, bộ, loại mảnh và thông tin sao, hiệu ứng của bộ. Đủ 44 ảnh WebP theo đường dẫn của `equipmentIcon`. Trong 46 ảnh thuộc bộ mới, 39 ảnh là trang bị và 7 ảnh `*-sigil.webp` là biểu tượng nhận diện bộ. Mỗi bộ gồm Crest, Collar và Bracer. Bộ 3★ chỉ cộng chỉ số. Bộ 4★ và 5★ kích hoạt hiệu ứng khi cùng một pet đeo đủ ba loại khác nhau thuộc bộ đó.

## Danh sách v6

| Sao | Các bộ có sẵn | Mảnh | Tỉ lệ rồng | Tỉ lệ trang bị | Mỗi mảnh nếu mở đồng thời |
| --- | --- | ---: | ---: | ---: | ---: |
| 3★ | Coppertrail, Skyhide, Budscout, Shellskip, Cinderpatch, Cloudtuft | 18 | 29,5% | 59,6% | ≈ 3,3111% |
| 4★ | Tideguard, Verdant Sentinel, Honeybloom, Frostfin | 12 | 6% | 4% | ≈ 0,3333% |
| 5★ | Prism Warden, Eclipse Regent, Sunforge Sovereign | 9 | 0,3% | 0,6% | ≈ 0,0667% |

Tỉ lệ tính trên một lượt thường trước bảo hiểm. Chia đều trong nhóm trang bị cùng sao, chỉ làm tròn khi hiển thị. Giữ tổng 5★ ở 0,9%. Mốc 10 cho ít nhất một phần thưởng 4★ trở lên. Mốc 80 bảo đảm rồng 5★. Trang bị 5★ vẫn tăng bộ đếm rồng. Chu kỳ 50 lượt cũ nếu có vẫn chạy đến khi nhận rồng 5★.

## Dữ liệu cần bảo vệ

Trước v6, DB cục bộ đã áp dụng 16/16 migration, gồm [equipment_sets](../../apps/game-server/prisma/migrations/20261204000500_equipment_sets/migration.sql). Có đủ 13 bộ và 39 mảnh. Có thể đổi danh sách quay bằng cấu hình hiện tại, không cần thêm bảng hay chèn lại mã.

| Món cũ | Sở hữu | Đang đeo | Đã nâng | Lượt quay ra món |
| --- | ---: | ---: | ---: | ---: |
| Vital Seed | 4 | 3 | 0 | 77 |
| Wind Feather | 2 | 1 | 0 | 92 |
| Fang Charm | 7 | 1 | 1 món +2 | 5 |
| Ruby Lens | 4 | 1 | 0 | 10 |
| Prism Relic | 2 | 0 | 0 | 2 |
| **Tổng** | **19** | **6** | **1 món +2** | **186** |

Hai hồ sơ sở hữu 19 bản. Có 13 bản trong túi, gồm Fang Charm +2. Trong 280 lượt v5 có 186 lượt ra đồ và 94 lượt ra rồng. Ngoài ra, 202 dòng `EconomyEntry` tham chiếu mã cũ. Không có mã cũ trong `InventoryStack` hoặc `MailAttachment`. Các số liệu này đo những đối tượng khác nhau, không cộng gộp.

Theo [schema Prisma](../../apps/game-server/prisma/schema.prisma), `OwnedEquipment` và `SummonPull` tham chiếu `EquipmentDefinition`, còn `EconomyEntry` tham chiếu `ItemDefinition`. Khóa ngoại chặn xóa khi còn tham chiếu. Giữ mã gốc cho biên nhận và lịch sử v5. Không sửa migration đã chạy, không đổi nghĩa mã cũ hoặc ghi đè lịch sử quay. Giữ ảnh cũ cho việc mở lại kết quả. Bag và phần thưởng PvE còn dùng `prism-relic.webp` cho vé Free Summon.

## Chọn cách phát trang bị 5★

Ưu tiên mở cả ba bộ cùng lúc để người chơi có thể tìm đủ 39 món ngay trong Shrine. Nhược điểm là rất khó hoàn thành bộ mong muốn chỉ bằng quay. Với chín món chia đều, một bộ cụ thể có xác suất 0,2% mỗi lượt thường. Từ kho trống, số lượt trung bình để có đủ ba mảnh khác nhau của bộ đó xấp xỉ **2.750** nếu chỉ tính tỉ lệ cơ bản và cho phép trùng. Lần lượt cần trung bình 500, 750 rồi 1.500 lượt cho mảnh mới tiếp theo. Đây là ước lượng, không phải mốc bảo đảm. Nên cho chọn mảnh còn thiếu bằng Long Ấn trong Shop và kiểm tra giá theo tốc độ nhận Ấn trước khi mở bán.

Phương án luân phiên chỉ mở một bộ 5★ mỗi đợt. Khi đó có 33 món trong một đợt, mỗi mảnh 5★ đạt 0,2%. Người chơi dễ nhắm bộ hơn nhưng phải đợi nếu lỡ đợt. Cần lịch do server quản lý, phiên bản riêng từng đợt và kiểm tra thời điểm đổi đợt khi client đang mở. Xem thêm [kế hoạch cân bằng bộ](EQUIPMENT_STATS_AND_SET_BALANCE_PLAN.md).

## Xử lý đồ đã sở hữu

**Phương án A · Đổi từng bản cùng sao.** Phù hợp khi muốn loại hẳn đồ cũ khỏi kho. Bảng dưới là đề xuất theo vai trò. Các chênh lệch tính ở +0, chưa gồm hiệu ứng bộ. Kiểm tra riêng sức mạnh của đội đang đeo trước khi quyết định đổi.

| Mã cũ | Mã đề xuất | Thay đổi khi đeo |
| --- | --- | --- |
| VITAL_SEED | BUDSCOUT_COLLAR | −65 HP |
| WIND_FEATHER | CLOUDTUFT_BRACER | −9 SPD, −2 điểm % né |
| FANG_CHARM | FROSTFIN_CREST | −5 ATK, −2 điểm % chí mạng |
| RUBY_LENS | FROSTFIN_BRACER | +14 ATK, −17 điểm % sát thương chí mạng |
| PRISM_RELIC | SUNFORGE_SOVEREIGN_COLLAR | −12 ATK, giữ 160 HP |

Giữ nguyên ID từng bản, chủ sở hữu, cấp Enhance, pet và ô đeo. Cả ba ô đều tự do. Có một trường hợp pet đeo trùng mã, cần bảo toàn cả hai bản. Tính lại chỉ số từ định nghĩa mới bằng `enhancedBonus`. Ví dụ Fang Charm +2 chuyển từ 24 ATK và 6% chí mạng sang 18 ATK và 3,6% chí mạng. Wind Feather mất nhiều SPD, có thể đổi bên đi trước trong PvE. Nếu muốn tránh làm yếu đội hiện có, dùng phương án B.

**Phương án B · Ngừng phát và giữ bản đã nhận.** Người chơi tiếp tục đeo, nâng hoặc rã theo luật Forge. Không cần chuyển dữ liệu sở hữu. Kho cũ vẫn có thể hiển thị cả hai thế hệ trang bị. Đây là cách ít rủi ro nhất trong thời gian chờ chốt bảng đổi.

## Kế hoạch triển khai ban đầu

1. **Chốt danh sách và phiên bản.** Dùng danh sách mã bộ được duyệt cho v6, lấy mảnh từ `equipmentCatalog`, nhóm theo sao. Loại mã thiếu bộ hoặc loại mảnh. Chặn nhóm rỗng, mã trùng, bộ thiếu mảnh và mã không có trong DB. Giới hạn theo phiên bản để bộ bổ sung sau này không tự làm thay đổi xác suất.
2. **Đồng bộ điểm phát thưởng.** Dùng chung danh sách cho server, preview và Rates. Trong [server](../../apps/game-server/src/players/economy.ts), đổi `bannerVersion` sang `prism-shrine-v6`, giữ `bannerPool = prism-shrine` để giữ pity. Vẫn tạo từng bản qua `grantEquipment`. Giao dịch cũ gửi lại cùng khóa phải trả biên nhận gốc. Nếu client đang dùng bảng tỉ lệ khác phiên bản server, yêu cầu tải lại trước khi quay mới.
3. **Chặn phát mã cũ từ nguồn khác.** Thay Fang Charm và Prism Relic trong [Shop](../../packages/game-core/src/shop.ts). Dùng chung một danh sách bốn món tân thủ cho [server](../../apps/game-server/src/players/equipment.ts) và [demo](../../apps/game-client/src/team/pet-equipment.ts), thử bốn món thay thế tương ứng trong bảng trên. Giữ khóa `starter-equipment` để tránh cấp lại. Kiểm tra quà thư, công cụ quản trị, lưu demo cũ và mức khó PvE sau thay đổi.
4. **Cập nhật giao diện.** Trong [Prism Shrine](../../apps/game-client/src/home/prism-shrine.ts), nhóm Rates theo sao và bộ, cho mở từng bộ xem ba ảnh, tên, xác suất và hiệu ứng. Dùng `equipmentIcon` cho rương thưởng. Giữ màu xanh dương, tím, vàng theo sao. Kiểm tra tên dài trên mobile, kết quả x10, Skip, Replay và lịch sử v5.
5. **Chuyển kho nếu chọn A.** Chạy thử trên bản sao DB. Báo số bản theo mã, cấp và vị trí đeo, so sánh chỉ số từng đội trước và sau. Sao lưu, tạm dừng ghi liên quan, kiểm kê lại, khóa dữ liệu trong giao dịch. Lưu đối chiếu ID, mã trước và sau, cấp, chủ, pet và ô đeo. Chỉ cập nhật `OwnedEquipment.itemCode` thuộc năm mã nguồn, không cộng thêm bản. Chạy lần hai phải đổi 0 bản. Nếu sai lệch thì hủy giao dịch. Nếu cần hoàn tác sau khi ghi, dùng ID đã lưu và kiểm tra trạng thái hiện tại, tuyệt đối tránh đổi ngược hàng loạt theo mã đích vì có thể lẫn đồ mới quay.
6. **Mở lại và theo dõi.** Đối chiếu số bản, cấp, ô đeo, số dư, pity và lịch sử. Khi quay lại phiên bản trước, dùng bản tương thích đọc được cả hai thế hệ. Giữ nguyên mọi biên nhận đã phát.

## Điều kiện nghiệm thu

- Duyệt toàn bộ chỉ số chọn thưởng trong từng nhóm sao. Mỗi mã hợp lệ đều có thể quay ra. Không thể nhận năm mã cũ, sigil, vé, quả EXP hoặc vật liệu. Sửa [test xác suất](../../packages/game-core/test/shrine-rates.test.mjs) đang kỳ vọng tên cũ, giữ kiểm tra biên xác suất và mốc 10, 50, 79, 80.
- Trên DB test riêng, kiểm tra quay x1, x10 bằng trứng và vé, gửi lại cùng khóa, túi đầy, nhận đồ trùng, đổi Shop, cấp tân thủ đúng một lần. Giao dịch thất bại không trừ tài sản hoặc tăng pity. Biên nhận v5 vẫn đọc được.
- Kiểm tra Bag, Pets, Forge, Practice và PvE với đồ mới. Ba mảnh khác nhau cùng bộ mới kích hoạt hiệu ứng 4★ hoặc 5★. Chạy lại kiểm thử bộ, cân bằng đội tân thủ và kiểm tra giao diện desktop, mobile.
