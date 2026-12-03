# Gemora · Players và Player profile

**Mục tiêu nghiệm thu.** Quản trị viên tìm được một tài khoản PLAYER bằng Account ID, email hoặc tên nhân vật đã xác nhận. Tài khoản mới đăng ký xuất hiện ngay trong Players. Admin mở, tải lại hoặc xem cùng hồ sơ ở hai tab mà quà ngày, pet, đội hình, trang bị và số dư của người chơi giữ nguyên.

Đây là bước đầu của [kế hoạch vận hành người chơi](ADMIN_PLAYER_OPERATIONS_PLAN.md). Phạm vi bàn giao gồm danh sách và hồ sơ chỉ đọc, dùng giao diện tiếng Anh. Schema hiện có đủ dữ liệu cho bước này.

Bước chuẩn bị có [hợp đồng dữ liệu và bộ tài khoản kiểm thử](ADMIN_PLAYERS_DATA_CONTRACT.md), với DTO, tài khoản có ID cố định và lệnh chụp/đối chiếu dữ liệu.

Ba bước API danh sách, API hồ sơ và nối dashboard đã triển khai ngày 30/11/2026. Đã chạy đạt 34 ca server cho quản trị, xác thực, Google và OpenAPI, cùng hai hành trình trình duyệt ở 1366 px và 390 px. Build server, admin, game client đạt. Baseline tài khoản kiểm thử vẫn khớp sau toàn bộ lượt kiểm tra.

## 1. Nguồn dữ liệu và quy tắc tìm

Danh sách bắt đầu từ `User` với `role = PLAYER`, bao gồm cả trạng thái ACTIVE lẫn LOCKED. Nối tùy chọn sang `PlayerProfile` qua `userId`. Khi đăng ký, Gemora thường đã tạo một dòng profile có `displayName`, mặc dù người chơi chưa tạo nhân vật. Dùng chung điều kiện của game để nhận diện nhân vật hoàn chỉnh: có `onboardingCompletedAt`, `playerName` và `avatarKey`. Tài khoản thiếu hẳn profile hoặc chỉ có thông tin đăng ký đều mang nhãn **No character created**. [Schema](../../apps/game-server/prisma/schema.prisma) · [Luồng đăng ký và nhận diện nhân vật](../../apps/game-server/src/auth/auth.service.ts)

| Người quản trị nhập | Cách tra | Kết quả mong đợi |
| --- | --- | --- |
| Account ID | Khớp chính xác UUID của `User.id`. Cũng dùng ID này khi mở hồ sơ. | Mở được tài khoản ngay cả khi chưa có dòng profile. |
| Email | Bỏ khoảng trắng hai đầu, chuyển chữ thường như luồng đăng nhập, khớp toàn bộ `normalizedEmail`. | Tìm được người mới đăng ký hoặc người đã chơi. Email trên danh sách được che một phần ở phía server. |
| Tên nhân vật | Tìm theo một phần `normalizedPlayerName` của nhân vật đã tạo. Giữ dấu, chuẩn hóa Unicode NFC, khoảng trắng và chữ hoa/thường theo onboarding. Ký tự `_` trong tên được hiểu theo nghĩa đen. | Gõ `bẢo` có thể tìm `Bảo Long`. Hai tên cùng khớp sẽ hiện hai hàng để admin đối chiếu ID. |
| Ô trống | Hiện danh sách theo bộ lọc. | Lọc độc lập `Account status` và `Character status`, ví dụ Locked + No character created. |

Danh sách lấy 25 tài khoản mỗi trang, sắp xếp theo `User.createdAt DESC, User.id DESC`. Chỉ đọc các trường cần cho bảng. Khi đổi truy vấn hoặc bộ lọc, quay về trang đầu và bỏ qua phản hồi cũ đến muộn.

## 2. Hai màn hình và hai API

| Màn hình | API đề xuất | Dữ liệu và hành vi |
| --- | --- | --- |
| **Players** | `GET /api/v1/admin/players?q=&status=&character=&cursor=` | Mỗi dòng có Account ID, email che một phần, tên hoặc No character created, trạng thái tài khoản, ngày đăng ký và View profile. Phản hồi gồm `items` và `nextCursor`. Dùng trạng thái tải, rỗng và lỗi thực của API. |
| **Player profile** | `GET /api/v1/admin/players/:userId` | Trả phần `account` cho mọi tài khoản PLAYER tìm thấy. Trả `character: null` khi chưa tạo nhân vật. Với nhân vật đã tạo, đọc tên, avatar, số ải mở đầu đã vượt, pet sở hữu, level từng pet, vị trí đội, bản trang bị và số dư từng loại tiền. |

Tiêu đề hồ sơ luôn có Account ID để admin đối chiếu. Phần **Account** hiển thị email, ngày đăng ký và Active/Locked. Khi chưa có nhân vật, hiện **No character created** và vẫn cho xem phần Account. Khi đã có nhân vật, hiển thị **Character**, **Pets and team**, **Equipment** và **Wallet**. Một dòng ví có số dư 0 hiển thị `0`. Loại tiền chưa có dòng ví hiển thị `Not initialized`. Khi quay lại từ hồ sơ, khôi phục truy vấn, bộ lọc và trang đang xem. Trên mobile, ưu tiên tên/trạng thái nhân vật và Account ID.

Cả hai endpoint dùng guard phiên và quyền ADMIN hiện có. Guest nhận 401, PLAYER nhận 403. Hồ sơ của một PLAYER chưa tạo nhân vật trả 200. UUID hợp lệ nhưng không có tài khoản PLAYER tương ứng trả 404. DTO chỉ chọn các trường cần thiết. Các thao tác khóa, giao dịch và audit thuộc những bước tiếp theo; màn hồ sơ thật chỉ hiển thị trạng thái tài khoản. [Guard của admin](../../apps/game-server/src/admin/admin.controller.ts)

## 3. Ranh giới chỉ đọc

Hồ sơ admin truy vấn Prisma theo tài khoản đích. Có thể dùng lại hàm đọc trang bị đã lưu sau khi đối chiếu các trường kết quả. Hai route gameplay `GET /players/me/home` và `GET /players/me/equipment` có thể ghi dữ liệu. Home gọi `dailyLogin`, có thể cấp pet Gem và trang bị khởi đầu. Equipment có thể cấp bù trang bị. Vì vậy danh sách và hồ sơ admin không gọi hai route này hoặc các hàm cấp thưởng, tạo ví, tạo nhân vật và cấp bù. Nếu phát hiện dữ liệu thiếu, màn hình hiển thị đúng phần đang thiếu. [Game Home và Equipment](../../apps/game-server/src/players/players.module.ts) · [Đọc và cấp trang bị](../../apps/game-server/src/players/equipment.ts)

## 4. Trình tự triển khai

| Bước | Dự kiến | Đầu việc và điểm kiểm tra |
| --- | ---: | --- |
| 1. Chốt dữ liệu và mẫu kiểm thử | 45 phút | Chốt hai hợp đồng API. Tạo các trường hợp thiếu profile, chưa hoàn tất onboarding, đã chơi và đang khóa trong DB kiểm thử. Chuẩn bị thêm một nhân vật đủ điều kiện nhận quà ngày nhưng chưa mở Home. |
| 2. Danh sách phía server | 60 phút | Bổ sung truy vấn trong `apps/game-server/src/admin/`, dùng guard hiện có. Kiểm tra 3 kiểu tra cứu, 2 bộ lọc, phân trang và quyền truy cập. |
| 3. Hồ sơ phía server | 75 phút | Đọc account trước, sau đó đọc phần nhân vật và tài sản theo đúng profile ID của tài khoản đó. Kiểm tra nhân vật rỗng, ví thiếu và số dư bằng 0. |
| 4. Nối dashboard | 90 phút | Nối `pages/PlayersPage.tsx` với API, mở hồ sơ theo Account ID trong `src/panels/`. Gỡ dữ liệu mẫu, bộ chọn Preview state và thao tác khóa demo khỏi luồng Players thật. Kiểm tra Back, Refresh, lỗi mạng và màn hình 390 px. |
| 5. Nghiệm thu | 120 phút | Chạy so sánh dữ liệu trước/sau trên PostgreSQL kiểm thử, quyền truy cập, build server/dashboard và ca trình duyệt bằng hai phiên admin/người chơi độc lập. |

**Tổng ước tính 6 giờ 30 phút** cho một người, với điều kiện DB kiểm thử và luồng đăng nhập hiện tại hoạt động. Các vị trí thực hiện theo [hướng dẫn cấu trúc dự án](../PROJECT_STRUCTURE.md).

## 5. Chi tiết ba bước triển khai tiếp theo

Phần chuẩn bị đã có DTO, tài khoản mẫu và công cụ baseline trong [hợp đồng dữ liệu](ADMIN_PLAYERS_DATA_CONTRACT.md). Ba bước dưới đây có tổng thời gian dự kiến 225 phút. Mỗi bước gồm kiểm tra chức năng trực tiếp. Phần nghiệm thu liên ứng dụng 120 phút trong lịch tổng thể tiếp tục dùng để kiểm chứng quyền, dữ liệu trước/sau và các tình huống lỗi.

### 5.1. API danh sách · 60 phút

**Đầu ra** là `GET /api/v1/admin/players` trả `items` và `nextCursor`, theo đúng DTO đã chốt.

| Thời gian | Việc thực hiện | Điều kiện hoàn thành |
| --- | --- | --- |
| 10 phút | Chuẩn bị controller/service thuộc `src/admin/`, đăng ký trong AdminModule, dùng AuthSecurity, SessionGuard và AdminGuard. Đưa hợp đồng DTO sang ranh giới `packages/shared-types/` khi backend và dashboard cùng tiêu thụ, duy trì export từ vị trí cũ. | Mỗi endpoint được bảo vệ tại server; hai ứng dụng dùng cùng định nghĩa dữ liệu. |
| 15 phút | Kiểm tra q/status/character/cursor. Chọn nhánh tìm UUID chính xác, email đầy đủ hoặc tên nhân vật chứa chuỗi đã chuẩn hóa. | Email hoa/thường và khoảng trắng được xử lý như đăng nhập. Tên tiếng Việt giữ dấu; ký tự gạch dưới được tìm theo nghĩa đen. |
| 20 phút | Đọc User có role PLAYER, nối profile tùy chọn, kết hợp bộ lọc bằng AND. Lấy 26 dòng để trả 25 dòng và biết còn trang. Cursor chứa mốc createdAt/userId, truy vấn trang sau dùng cặp nhỏ hơn theo thứ tự giảm dần. Che email trong DTO ở server. | Đủ cả ACTIVE/LOCKED và hai nhóm nhân vật; profile thiếu vẫn xuất hiện. Những dòng cùng giờ tạo có thứ tự ổn định theo ID. |
| 15 phút | Bổ sung hợp đồng Swagger và kiểm tra bằng bộ dữ liệu 33 PLAYER. Thử q rỗng, email/UUID/tên, lọc kết hợp, hai trang và cursor sai. | Danh sách đầy đủ đi qua hai trang 25 + 8, không trùng ID trong tập cố định. ADMIN bị loại khỏi kết quả. |

Mã phản hồi gồm 200 cho kết quả hoặc danh sách rỗng, 400 cho query sai, 401 cho phiên không hợp lệ và 403 cho tài khoản thiếu quyền. Cursor được giải mã và xác thực trước truy vấn. Các câu SQL tùy chỉnh dùng tham số ràng buộc. Kiểm tra truy vấn thực trước khi quyết định thêm chỉ mục.

### 5.2. API hồ sơ · 75 phút

**Đầu ra** là `GET /api/v1/admin/players/:userId` trả `account` và `character` tùy chọn.

| Thời gian | Việc thực hiện | Điều kiện hoàn thành |
| --- | --- | --- |
| 10 phút | Xác thực UUID và tìm đúng User có role PLAYER. Tính trạng thái nhân vật theo cùng điều kiện của game. | User thiếu profile và profile chưa onboarding đều trả 200 với character null. Đích không có trong tập PLAYER trả 404. |
| 25 phút | Đọc profile, pet/slot, trang bị, Gold và Prism Stone theo đúng profileId lấy từ User. Sắp xếp ổn định. Dùng một snapshot đọc nhất quán khi cần nhiều truy vấn. | Đúng chủ sở hữu, đúng level/slot/trang bị. Luôn trả hai loại tiền, balance null khi thiếu dòng ví, 0 khi số dư thực bằng 0. |
| 15 phút | Ánh xạ DTO, giới hạn trường trả về, hoàn thiện Swagger và lỗi. Giữ phép đọc tách khỏi các hàm tạo dữ liệu hoặc phát thưởng. | Hồ sơ thể hiện dữ liệu đã lưu, kể cả khi thiếu pet/trang bị khởi đầu. |
| 25 phút | Thử từng tài khoản đặc biệt, mở lặp hồ sơ, đọc đồng thời và đối chiếu baseline. | QA Daily chưa có thêm DailyClaim. QA Legacy vẫn thiếu starter pet, gear và grant. Ví, pet và trang bị giữ nguyên qua các lần đọc. |

Phép kiểm tra baseline dùng công cụ đã chuẩn bị. Phiên admin và người chơi chạy trong browser context độc lập để cookie không ghi đè nhau. Sau so sánh baseline, có thể thử Home trong transaction rollback hoặc một tài khoản kiểm thử riêng để giữ bộ dữ liệu dùng cho bước UI.

### 5.3. Nối dashboard · 90 phút

**Đầu ra** là hành trình Players → View profile → Back to players chạy trên API thật và có thể tải lại.

| Thời gian | Việc thực hiện | Điều kiện hoàn thành |
| --- | --- | --- |
| 15 phút | Thêm API client thuộc tính năng Players, dùng cùng DTO, gửi cookie, no-store và timeout. Hủy request khi rời màn hoặc đổi đối tượng. Chuyển 401 về đăng nhập, 403 hiển thị Access denied. | Lỗi xác thực có phản hồi đúng. Response cũ không ghi đè kết quả tìm kiếm mới. |
| 25 phút | Nối PlayersPage với API. Ô tìm kiếm gửi khi Enter/bấm Search. Có bộ lọc Account status và Character status, Next/Previous theo chuỗi cursor. Khi thay bộ lọc, trở về trang đầu. | Tìm, lọc và đổi trang bằng dữ liệu thật. Một lần gửi tạo một lần tải, nút phân trang bị khóa trong lúc tải. |
| 25 phút | Làm panel hồ sơ trong `src/panels/`, lấy dữ liệu theo userId. Hiển thị Account, Character, Pets and team, Equipment, Wallet. Dùng nhãn danh mục game khi có, hiện species/itemCode làm phương án dự phòng. | Mở đúng tài khoản. No character created, Not initialized và số dư 0 hiển thị riêng đúng dữ liệu. |
| 10 phút | Lưu trạng thái trang Players, query, bộ lọc, cursor và tài khoản đang mở vào URL; lưu chuỗi cursor của Previous trong history.state để khôi phục sau F5. Xử lý Back và Forward bằng API lịch sử trình duyệt hiện có. | Đóng hồ sơ giữ đúng kết quả vừa tra. Nếu cursor không hợp lệ sau khi dữ liệu thay đổi, hiển thị thông báo và cho quay về trang đầu. |
| 15 phút | Kiểm tra 1366 px và 390 px, loading/empty/error, Retry, hồ sơ 404 và chuyển nhanh giữa hai người. Bỏ Preview state, Sample data và thao tác khóa demo khỏi màn Players thật. | Bảng ưu tiên tên/ID/trạng thái trên mobile; panel cuộn được; mọi nhãn, lỗi và nút hành động bằng tiếng Anh. |

Khi tải lại sau lỗi, giữ nguyên tiêu chí tra cứu. Hồ sơ đang mở chỉ hiển thị dữ liệu của đúng userId, dọn dữ liệu người trước khi chuyển người. Trường hợp API không kết nối được có Retry; danh sách thành công nhưng trống hiển thị No players found.

### 5.4. Điểm bàn giao

| Mốc | Bằng chứng cần có |
| --- | --- |
| API danh sách xong | Truy vấn toàn bộ fixture cho đúng 33 PLAYER, tìm đúng ba kiểu khóa, bộ lọc kết hợp đúng, phân trang 25 + 8. |
| API hồ sơ xong | Từng hồ sơ đặc biệt trả đúng DTO; baseline trước/sau đọc lặp và đồng thời khớp hoàn toàn. |
| Dashboard xong | Ca Playwright cho luồng tra email → mở người chưa có nhân vật → Back → tra tên → xem tài sản → giả lập lỗi → Retry trên desktop/mobile. |
| Nghiệm thu chung | Build server và dashboard đạt; các kiểm thử API, phân quyền và hồ sơ chỉ đọc đạt trên gemora_admin_test; tài liệu API và đường dẫn cấu trúc được cập nhật. |

## 6. Các ca phải đạt

| Ca | Cách kiểm tra | Điều kiện đạt |
| --- | --- | --- |
| Tài khoản chưa có nhân vật | Tra cả tài khoản thiếu profile và tài khoản có `displayName` nhưng chưa onboarding bằng ID/email. Mở rồi tải lại hồ sơ. | Mỗi tài khoản hiện đúng một dòng, mở được phần Account, hiện No character created. Không tự tạo profile hoặc ghi bổ sung trường thiếu. |
| Tìm kiếm và phân trang | Thử email viết hoa có khoảng trắng, tên tiếng Việt dạng Unicode tổ hợp, tên chứa dấu gạch dưới, hai tên gần giống, hai trang có nhiều tài khoản cùng giờ đăng ký. | Kết quả đúng quy tắc trên, thứ tự ổn định, không trùng hoặc mất dòng trong tập dữ liệu cố định. |
| Hồ sơ có tài sản | Chuẩn bị hai người chơi có pet, trang bị và số dư khác nhau. Một ví có số dư 0, một loại tiền chưa có dòng ví. | Mỗi hồ sơ chỉ hiển thị tài sản đúng chủ, mức pet/slot đội và trạng thái trang bị đúng dữ liệu lưu. Phân biệt được 0 với Not initialized. |
| Hồ sơ cũ còn thiếu vật phẩm khởi đầu | Chuẩn bị nhân vật đã hoàn tất onboarding nhưng chưa có pet Gem, trang bị khởi đầu hoặc dấu cấp tương ứng. Mở từng phần của hồ sơ bằng admin. | Pet và trang bị vẫn thiếu như trước. Các bảng tài sản và PlayerGrant không xuất hiện dòng cấp bù. |
| Đọc lặp và đọc đồng thời | Với nhân vật đủ điều kiện nhận quà, dùng truy vấn DB trực tiếp chụp các dòng `DailyClaim`, `PlayerGrant`, `OwnedPet`, `OwnedEquipment`, `PlayerWallet`, `InventoryStack`, `EconomyTransaction` và `EconomyEntry` của họ. Thực hiện tìm, mở hồ sơ 5 lần, F5 và đọc từ hai tab. Chụp lại trực tiếp, đối chiếu cả giá trị và ID. | Hai bản chụp giống nhau, kể cả số dư, slot và số lượng. Sau đó người chơi thật vào Home lần đầu trong ngày vẫn nhận đúng quà. Vào Home lần hai không tạo thêm lượt nhận. Chạy trong cùng ngày game theo Asia/Ho_Chi_Minh. |
| Quyền và điều hướng | Mở chi tiết bằng guest, PLAYER, ADMIN; thử một ID không tồn tại. Từ kết quả đã lọc, mở rồi quay lại, sau đó thử lỗi kết nối. | Đúng các mã phản hồi đã chốt; trạng thái tìm kiếm được giữ khi quay lại. Lỗi tải hiển thị Retry và danh sách rỗng hiển thị No players found. |
