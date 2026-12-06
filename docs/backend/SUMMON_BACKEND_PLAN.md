# Kế hoạch hoàn thiện Summon cho tài khoản Gemora

Ngày rà soát 04/12/2026. Mục tiêu là người chơi đăng nhập, quay x1 hoặc x10 ở Prism Shrine, thấy thưởng trong Pets hoặc Bag, rồi đăng nhập lại trên thiết bị khác vẫn thấy đúng tài sản, tiến độ bảo hiểm và lịch sử.

## Hiện trạng

| Thành phần | Kết quả rà soát |
| --- | --- |
| Sảnh | `/home` sau đăng nhập dùng `accountSummons`. Trong bản phát triển, `/?preview=home` dùng `previewSummons`, quay miễn phí và giữ lịch sử trong bộ nhớ của sảnh. Hai đường này có thể mở cùng một giao diện. |
| API | `POST /api/v1/players/me/economy/summon` nhận `count` bằng 1 hoặc 10 và `requestKey` dạng UUID. Server xác định hồ sơ từ phiên đăng nhập. `GET /api/v1/players/me/economy/summon/history` trả tối đa 25 đợt mỗi trang, x10 nằm trọn trong một đợt. |
| Giao dịch | Server khóa hồ sơ, tra biên nhận theo khóa yêu cầu, kiểm tra chỗ trống, trừ trứng, quay thưởng, cấp tài sản và ghi tiến độ bảo hiểm trong một transaction. Gửi lại cùng khóa và số lượt trả về biên nhận cũ. |
| Client | Client đã có History, Resume và Replay. Khóa của yêu cầu đang chờ nằm trong `sessionStorage` theo hồ sơ. Sau khi ghi, client đọc lại Home để cập nhật trứng, danh sách pet và bảo hiểm. Bag đọc kho từ API khi mở. |
| Kiểm thử | Test tích hợp API đã có trường hợp hai phiên cùng gửi một khóa, thiếu trứng, đọc lịch sử và cách ly tài khoản. Các bài Playwright của Prism Shrine chủ yếu đi từ đường preview. Cần bổ sung một luồng giao diện đi hết qua API và PostgreSQL. |

Đối chiếu trên bản làm việc hiện tại. Hai file [nối Summon](../../apps/game-client/src/home/shrine-summons.ts) và [hiển thị lịch sử](../../apps/game-client/src/home/shrine-history.ts) đang chưa được Git theo dõi. Khi đóng gói cần đưa chúng vào cùng thay đổi của client và server.

## Đánh giá database

Kiểm tra chỉ đọc trên PostgreSQL `gemora_dev` cho thấy **15/15 tên migration khớp với repo**, có mã trứng, Dragon Seal và đủ 5 món của banner đang mở. DB có 13 bộ với 39 mảnh. Pool hiện hành gồm 10 loài rồng và 5 món trang bị riêng. Tại thời điểm kiểm tra có **0 giao dịch SUMMON và 0 dòng SummonPull**. Việc xác nhận một lượt quay thành công qua giao diện thuộc bước nghiệm thu trên DB kiểm thử.

| Dữ liệu cần lưu | Nơi lưu và lý do đủ dùng |
| --- | --- |
| Đợt quay và giá đã trả | `EconomyTransaction` có khóa duy nhất theo hồ sơ, loại giao dịch và khóa yêu cầu. `EconomyEntry` lưu biến động trứng và thưởng, kể cả khi giá của banner về sau thay đổi. |
| Kết quả từng lượt | `SummonPull` lưu thứ tự, phiên bản banner, sao, mã rồng hoặc trang bị, cờ trùng và số Seal đã cấp. DB kiểm tra mỗi lượt có đúng một loại thưởng. Biên nhận vẫn đọc được sau khi trang bị đã phân giải. |
| Tài sản | `OwnedPet` lưu một rồng mỗi loài trên một hồ sơ. `OwnedEquipment` cấp ID riêng cho từng bản trang bị. `InventoryStack` giữ trứng và Dragon Seal với mã hiện hành `MEMORY_SHARD`. |
| Bảo hiểm | `PlayerBannerState` lưu hai bộ đếm theo hồ sơ và nhóm banner, có cờ cho chu kỳ 50 lượt của tài khoản cũ. |

**Đề xuất dùng schema hiện tại.** Chỉ cân nhắc migration cho quản lý banner khi có yêu cầu vận hành cụ thể, chẳng hạn đặt lịch mở nhiều banner từ admin. Với Prism Shrine hiện tại, danh mục và luật trong game-core đã đủ. Việc phát hành 39 mảnh theo bộ là quyết định cân bằng riêng trong [kế hoạch trang bị](../gameplay/EQUIPMENT_STATS_AND_SET_BALANCE_PLAN.md).

## Các bước triển khai

1. **Xác nhận đường chơi trên tài khoản.** Dùng hồ sơ ở DB kiểm thử, vào `/home`, nhận 10 trứng điểm danh rồi quay x1. Kiểm tra cả nút Summon ở sảnh, bộ đếm trứng và lối từ Pets. Đối chiếu ID biên nhận trả về với History, số trứng với Bag, phần thưởng với tài sản. Nếu một lối vẫn mở preview, sửa chỗ chọn nguồn ở sảnh. Khi mất phiên, đưa người chơi về đăng nhập và khôi phục đúng hồ sơ.
2. **Chốt hợp đồng ghi và khôi phục.** Giữ hai endpoint hiện tại. Một lần bấm mới sinh một UUID. Khi POST mất phản hồi hoặc lần đọc Home sau đó lỗi, Resume dùng lại UUID. Khi mở tab hoặc thiết bị khác, History đọc lại kết quả đã ghi. Replay và Skip chỉ phát biên nhận. Kiểm tra lỗi thiếu trứng, đầy Equipment, đầy Items khi cần tạo stack Seal mới và xung đột khóa có thông báo đúng để người chơi xử lý.
3. **Giữ trách nhiệm rõ trong mã.** Game-core sở hữu pool, giá và luật bảo hiểm. Server sở hữu việc rút ngẫu nhiên, ghi sổ và cấp tài sản dưới khóa hồ sơ. Giao diện Shrine chỉ trình bày kết quả. Ưu tiên dùng lại các hàm cấp pet, cấp trang bị và cập nhật stack hiện có. Logic tăng hoặc đặt lại hai bộ đếm hiện viết ở server và preview. Khi chỉnh phần này, gom phép chuyển trạng thái vào một hàm thuần ở game-core, có test cho mốc 10, 80 và chu kỳ cũ. Giữ cách đọc biên nhận cũ theo phiên bản đã lưu.
4. **Nghiệm thu xuyên suốt.** Dùng test API/DB có sẵn cho tính nguyên tử và thử đồng thời. Bổ sung Playwright cho tài khoản đăng nhập với backend thật trên DB `_test`. Kiểm tra cả desktop và mobile. Chỉ sửa những chỗ sai lệch mà các kịch bản dưới đây tái hiện được.

| Kịch bản | Điều kiện đạt |
| --- | --- |
| Quay x1 và x10 | Trừ đúng 10 hoặc 100 trứng. Mỗi đợt có một biên nhận và đúng 1 hoặc 10 kết quả theo thứ tự. Rồng mới vào Pets, đồ vào Bag ở +0 với ID riêng, rồng trùng nhận 5/15/50 Dragon Seals theo 3/4/5 sao. |
| F5, đăng xuất rồi đăng nhập ở phiên khác | Cùng tài khoản đọc lại đúng biên nhận, tài sản và bộ đếm. Tài khoản khác chỉ thấy lịch sử của mình. |
| Mất mạng sau khi server đã ghi, hoặc làm mới Home thất bại | Resume trả đúng ID và các phần thưởng ban đầu. Kiểm tra số trứng, số bản trang bị và Seal sau khi thử lại. Replay và Skip không phát sinh POST. |
| Hai tab và kho gần đầy | Hai tab gửi cùng khóa chỉ chi một lần. Hai khóa khác nhau tranh số trứng cuối chỉ có một giao dịch đủ tiền. Với kho Equipment 21/30, x10 bị chặn vì cần 10 ô trống. Lỗi giữa đợt phải hoàn tác trứng, thưởng, bộ đếm và lịch sử cùng nhau. |
| Mốc bảo hiểm | Trong 10 lượt có ít nhất một thưởng 4★+. Trong 80 lượt có rồng 5★. Trang bị 5★ chỉ đặt lại bộ đếm 4★+. Tài khoản có cờ chu kỳ cũ được hưởng mốc 50 đến khi nhận rồng 5★. |

Điểm đối chiếu khi triển khai gồm [luật quay](../../packages/game-core/src/economy.ts), [controller](../../apps/game-server/src/players/economy.controller.ts), [giao dịch](../../apps/game-server/src/players/economy.ts), [schema](../../apps/game-server/prisma/schema.prisma), [test tích hợp API](../../apps/game-server/test/auth.integration.test.ts) và [test giao diện Shrine](../../apps/game-client/test/prism-shrine.spec.mjs).

## Kết quả triển khai ngày 04/12/2026

- Server và preview dùng chung `advanceShrineGuarantee` trong game-core. Trang bị 5★ chỉ đặt lại bộ đếm 4★+. Rồng 5★ kết thúc chu kỳ cũ 50 lượt và mở chu kỳ 80 lượt.
- Khi API trả 401 trong lúc quay, tải lại Home sau khi quay hoặc đọc History, Shrine kiểm tra lại phiên đăng nhập. Yêu cầu chưa rõ kết quả vẫn gắn với hồ sơ ban đầu để Resume sau khi đăng nhập lại.
- [Kiểm thử tài khoản qua trình duyệt](../../apps/game-client/test/account-summon.spec.mjs) dùng API và PostgreSQL thật. Bài x1 nhận trứng từ điểm danh và làm mất phản hồi POST sau khi server ghi. Bài x10 chuẩn bị đủ 100 trứng và làm hỏng lần đọc Home sau khi ghi. Cả hai kiểm tra Resume sau F5, Replay, Skip, Pets, Bag và History sau khi đăng nhập ở phiên trình duyệt mới.
- [Kiểm thử giao dịch](../../apps/game-server/test/database.integration.test.ts) bao phủ kho Equipment 21/30 và kho Items đầy khi phải cấp stack Seal đầu tiên. [Kiểm thử bảo hiểm](../../packages/game-core/test/shrine-rates.test.mjs) chạy trọn chu kỳ 50 và 80 lượt.
- Để chạy lại, đặt `TEST_DATABASE_URL` tới PostgreSQL riêng có tên kết thúc bằng `_test`, áp dụng các migration của repo lên chính DB đó và build server. Từ thư mục gốc chạy `npm run test:browser -w @gemora/game-client -- account-summon.spec.mjs`. Cấu hình mặc định của Playwright cần hai cổng 8080 và 3000 trống.
