# Gemora · Kế hoạch quản lý người chơi

**Mốc 30/11/2026.** Dự kiến một người làm 4 ngày, mỗi ngày khoảng 6–7 giờ tập trung, có ngày thứ 5 để xử lý lỗi và diễn tập. Ngôn ngữ giao diện admin là tiếng Anh. Đợt này ưu tiên tra cứu một tài khoản từ khi đăng ký, giải thích biến động tài sản, xử lý khóa/mở và đo hoạt động trong game. Kế hoạch tổng thể về phiếu hỗ trợ tiếp tục ở [ADMIN_OPERATIONS_PLAN.md](ADMIN_OPERATIONS_PLAN.md).

## 1. Điểm xuất phát

| Khu vực | Hiện trạng trong mã | Việc cần làm |
| --- | --- | --- |
| Truy cập và hạ tầng | Admin đăng nhập qua game server, kiểm tra phiên và vai trò ở `GET /api/v1/admin/me`. Màn Service status kiểm tra Game API và PostgreSQL độc lập mỗi 30 giây khi hiển thị. | Dùng lại lớp bảo vệ admin và màn kiểm tra dịch vụ. Tách nhịp đo hoạt động của người chơi khỏi nhịp kiểm tra dịch vụ. |
| Dashboard | Overview, Players, Stages và Battle log có dữ liệu mẫu. Nút khóa trên Players chỉ sửa React state. Pets đã đọc danh mục chung của game. | Chuyển Overview và Players sang API. Đặt các màn xem thử trong nhóm riêng, giữ catalog pet đồng bộ với game. |
| Tài khoản và nhân vật | `User` có thể chưa có `PlayerProfile`. Đăng ký cũng có thể tạo sẵn một dòng profile chỉ có `displayName`. Game xác định nhân vật sẵn sàng bằng `onboardingCompletedAt`, `playerName` và `avatarKey`. | Tra từ `User.id`, nối profile tùy chọn và dùng chung điều kiện sẵn sàng với game. Trả kết quả cho cả hai dạng tài khoản chưa tạo nhân vật. |
| Hồ sơ và tài sản | Game Home có thể phát quà ngày, pet Gem và trang bị khởi đầu. Màn trang bị cũng có thể cấp bù trang bị. Sổ giao dịch có các dòng tăng/giảm và kết quả từng lượt triệu hồi. | Viết truy vấn đọc dành cho admin. Tái sử dụng phép đọc lịch sử và cấu trúc biên nhận hiện có. |
| Phiên | `AuthSession` có hạn dùng và thời gian thu hồi. `AuthService.current` kiểm tra phiên cùng trạng thái tài khoản trên mỗi yêu cầu được bảo vệ. Schema chưa ghi nhịp hoạt động trong game hoặc nhật ký admin. | Thêm thời điểm hoạt động, bảng audit và lệnh khóa/mở có hiệu lực ở server. |

[Schema](../../apps/game-server/prisma/schema.prisma) · [Xác thực và trạng thái nhân vật](../../apps/game-server/src/auth/auth.service.ts) · [Game Home và trang bị](../../apps/game-server/src/players/players.module.ts) · [Sổ giao dịch](../../apps/game-server/src/players/economy.ts) · [Dashboard](../../apps/admin-dashboard/src/App.tsx)

## 2. Đối chiếu với công cụ vận hành game

| Công cụ | Cách họ làm | Áp dụng cho Gemora |
| --- | --- | --- |
| PlayFab Game Manager | Từ Players, quản trị viên tìm tài khoản và mở hồ sơ theo ID. Hồ sơ dẫn đến dữ liệu nhân vật và lịch sử giao dịch. Khi áp dụng ban, token hiện có mất hiệu lực và các lần xác thực tiếp theo bị từ chối. | Một tài khoản có một đường dẫn hồ sơ ổn định. Mở biên nhận ngay từ hồ sơ. Kiểm chứng việc khóa bằng phiên game đang sử dụng. [Players](https://learn.microsoft.com/en-us/gaming/playfab/player-progression/player-data/using-the-players-page) · [Transaction history](https://learn.microsoft.com/en-us/gaming/playfab/economy-monetization/economy-v2/inventory/transaction-history) · [Player bans](https://learn.microsoft.com/en-us/xbox/playfab/player-progression/player-data/player-bans) |
| Nakama Console | Hồ sơ phân tab Account, Wallet và Payments. Wallet cung cấp sổ biến động tài sản. Nakama có thể xác định hiện diện thông qua socket đang kết nối. | Đưa giao dịch Gold, Prism Stone, mảnh và pet vào Transactions. Có thể dùng socket để đo kết nối nếu Gemora triển khai multiplayer. [Console](https://heroiclabs.com/docs/nakama/getting-started/console/) · [Online indicator](https://heroiclabs.com/docs/nakama/concepts/user-accounts/) |
| GameAnalytics Realtime | Các chỉ số tổng quan tự làm mới khoảng mỗi phút. Luồng sự kiện chi tiết có nhịp cập nhật nhanh hơn. | Overview cập nhật một lần mỗi phút, in giờ đo dưới con số. Cửa sổ hoạt động 2 phút là thông số đề xuất riêng cho Gemora. [Realtime dashboard](https://docs.gameanalytics.com/products-and-features/analytics-iq/realtime/overview/) |

## 3. Các màn hình quản trị

| Màn hình | Nội dung và hành vi |
| --- | --- |
| **Overview** | Ba thẻ `Registered accounts`, `Locked accounts`, `Active in the last 2 minutes`. Hai thẻ đầu dẫn tới Players với bộ lọc tương ứng. Thẻ hoạt động có giờ đo, nút Refresh và mô tả cách đếm. Bên dưới hiển thị các thao tác quản trị gần nhất. |
| **Players** | Bảng gồm Account ID có nút sao chép, Character, Email được che một phần, Account status, Character status, Created. Tìm bằng UUID tài khoản, email đầy đủ đã chuẩn hóa hoặc tên nhân vật. Lọc Active/Locked và Created/No character. Phân trang 25 dòng, sắp xếp theo `createdAt` rồi `id` giảm dần. Giữ bộ lọc và vị trí khi quay lại từ hồ sơ. |
| **Player profile** | Tiêu đề luôn có Account ID. Các tab là Summary, Transactions và Audit log. Summary hiển thị ngày đăng ký, trạng thái, nhân vật, tiến độ `openingCleared`, pet/đội, trang bị và số dư Gold/Prism Stone đã ghi nhận. Khi chưa tạo nhân vật, hiển thị `No character created`; vẫn mở được phần tài khoản và lịch sử xử lý. Phân biệt ví chưa khởi tạo với số dư thực bằng 0. |
| **Transactions** | Tra mã giao dịch trên toàn game hoặc mở từ hồ sơ để lọc sẵn đúng người. Lọc loại, khoảng thời gian, tài khoản. Biên nhận hiển thị mã, giờ, chủ tài khoản, loại và từng dòng tài sản có dấu +/−. Với Summon, hiển thị từng pet, số sao, cờ trùng và số mảnh. Có liên kết về hồ sơ. |
| **Audit log** | Bảng thời gian, admin thực hiện, tài khoản bị tác động, hành động, trước/sau, lý do, số phiên đã thu hồi và mã thao tác. Lọc theo người thực hiện, người bị tác động, loại và khoảng ngày. Tab trong hồ sơ luôn giới hạn theo tài khoản đang xem. |
| **Service status** | Duy trì Game API, PostgreSQL, thời điểm kiểm tra, độ trễ và Check again. |

Trên màn hình nhỏ, Players ưu tiên Character hoặc No character created, Account ID và trạng thái. Chi tiết tài sản, lý do khóa và lịch sử mở ở trang hồ sơ. Reports có thể dẫn vào cùng hồ sơ bằng Account ID trong giai đoạn phiếu hỗ trợ.

## 4. Cách đếm tài khoản đang hoạt động

| Phương án | Đo được gì | Chi phí và giới hạn |
| --- | --- | --- |
| Đếm cookie hoặc phiên còn hạn | Số phiên đăng nhập còn hiệu lực | Phiên hiện tại mặc định có thể kéo dài 7 ngày. Một người có nhiều phiên. Phù hợp để kiểm tra xác thực. |
| **Game gửi heartbeat qua HTTP, dashboard lấy số theo phút** | Tài khoản có tab game hiển thị và đã liên lạc gần đây | Tận dụng HTTP và PostgreSQL sẵn có. Có độ trễ hữu hạn khi đóng tab hoặc mất mạng. **Đề xuất cho 4–5 ngày.** |
| Theo dõi kết nối WebSocket | Tài khoản có ít nhất một kết nối game đang mở | Có thể cập nhật nhanh hơn. Cần xử lý ngắt bất thường, kết nối lại, nhiều thiết bị và nhiều server. Phù hợp khi game có hạ tầng realtime dùng chung. |

1. Sau khi xác minh phiên PLAYER, game gửi heartbeat ngay, kể cả tại màn tạo nhân vật. Gửi lại mỗi 30 giây khi tab hiển thị và một lần khi quay lại tab. Dừng bộ đếm khi đăng xuất, khi tab ẩn hoặc phiên hết hiệu lực. Bỏ qua nhịp nếu yêu cầu trước còn chạy.
2. Server cập nhật `AuthSession.lastGameSeenAt` từ đồng hồ server cho phiên đã xác thực. Trường mới nullable, có chỉ mục phục vụ truy vấn thời gian. Chỉ endpoint game ghi nhịp; mở dashboard, tra hồ sơ và kiểm tra health đều không ghi. Phiên cũ bắt đầu có dữ liệu từ nhịp đầu tiên. Việc gửi tín hiệu không gia hạn phiên và không yêu cầu nhân vật đã sẵn sàng.
3. Ở thời điểm T, đếm các `userId` khác nhau có role PLAYER, status ACTIVE và ít nhất một phiên chưa hết hạn, chưa thu hồi với `lastGameSeenAt` nằm trong (T − 120 giây, T]. Cùng tài khoản trên ba tab hoặc hai thiết bị vẫn bằng một. Chỉ đăng xuất một thiết bị thì thiết bị khác còn hoạt động vẫn được tính.
4. Dashboard lấy một ảnh chụp khi mở, mỗi 60 giây khi hiển thị và khi nhấn Refresh. Giữ giá trị trước trong lúc tải. Nếu lần tải mới lỗi, hiển thị `Update failed` và thời điểm thành công cuối; lần đầu lỗi hiển thị `Unavailable`. Dùng số 0 cho lần đo thành công thực sự có kết quả bằng 0.
5. Ví dụ nhịp cuối lúc 10:00:20. Nếu người chơi đóng game, phiên này rời cửa sổ đo lúc 10:02:20. Nếu dashboard lấy số đúng đầu phút, thay đổi xuất hiện lúc 10:03. Nếu tài khoản bị khóa, mọi lần đo sau khi khóa thành công đều loại tài khoản ngay. Đồng hồ làm mới chỉ quyết định lúc admin thấy thay đổi.

Hợp đồng thẻ gồm `activeAccounts`, `asOf`, `windowSeconds` và `refreshSeconds`. Diễn giải bằng tiếng Anh ngay trên thẻ, ví dụ “Unique accounts with a visible game tab that contacted the server in the past 2 minutes.” Có thể thêm biểu đồ 24 giờ hoặc mức cao nhất sau khi server lưu mẫu theo lịch cả khi không có admin mở trang.

## 5. Hợp đồng API và ràng buộc dữ liệu

Các đường dẫn dưới đây dùng tiền tố `/api/v1`. Đây là API đề xuất cho đợt tới.

| Endpoint | Hành vi chính |
| --- | --- |
| `GET /admin/players` | Tìm và phân trang từ `User` với role PLAYER. Lọc theo query/status/character. UUID và email khớp chính xác, tên nhân vật hỗ trợ tìm một phần theo quy tắc chuẩn hóa đang dùng. |
| `GET /admin/players/:userId` | Trả account và phần nhân vật tùy chọn. Tài khoản có thật nhưng thiếu nhân vật trả 200. ID hợp lệ không thuộc tập người chơi trả 404. Chỉ chọn các trường cần hiển thị. |
| `GET /admin/transactions`, `GET /admin/transactions/:transactionId` | Dùng một API danh sách cho cả trang chung và tab hồ sơ. Lọc `userId`, `kind`, `from`, `to`. Phân trang theo `createdAt, id`; đánh giá chỉ mục theo thứ tự này cho truy vấn toàn game. Đối chiếu loại hiện có: DAILY_LOGIN, SUMMON, EXCHANGE, MAIL_CLAIM. |
| `PATCH /admin/players/:userId/status` | Nhận trạng thái đích, lý do, phiên bản đối tượng đã đọc và request ID riêng cho mỗi lần xác nhận. Trả trạng thái cuối, số phiên thu hồi và audit ID sau khi commit. |
| `GET /admin/audit-log` | Phân trang, lọc theo admin, tài khoản đích, hành động và thời gian. Tab trong hồ sơ truyền cùng `userId`. |
| `POST /players/me/presence` | Nhận phiên từ cookie; role PLAYER, không phụ thuộc nhân vật. Ghi thời gian server cho đúng phiên, trả 204. |
| `GET /admin/metrics` | Đếm tài khoản đăng ký, đang khóa, đang hoạt động và trả mốc đo. Thẻ hoạt động và Last updated dùng cùng mốc server. |

**Hồ sơ chỉ đọc.** Tách truy vấn admin khỏi bộ điều khiển gameplay. Truy vấn account, profile, wallet, pet, equipment và ledger chỉ thực hiện phép đọc. Khi có thể, dùng lại phép chiếu biên nhận hiện có. Tránh gọi Home, Equipment hoặc helper khởi tạo dữ liệu. Kiểm thử với nhân vật đủ điều kiện nhận quà hôm nay nhưng chưa mở Home. Sau nhiều lần admin mở hồ sơ, cả số dư lẫn số dòng ở các bảng thưởng phải giữ nguyên. Sau đó người chơi vào Home vẫn nhận đúng quà của mình.

**Khóa và mở khóa.** Mục tiêu chỉ là tài khoản PLAYER. Guard xác minh ADMIN trên server. Lệnh ghi áp dụng kiểm tra origin và JSON hiện có, cho phép admin origin tường minh trên handler. Hiển thị Account ID, trạng thái đích và yêu cầu lý do trước khi xác nhận. Trong cùng một transaction PostgreSQL, kiểm tra phiên bản, ghi trạng thái, thu hồi tất cả phiên hiện hành khi khóa và thêm một dòng AdminAuditLog. Khi mở khóa, giữ nguyên các dấu thu hồi. Người chơi phải đăng nhập mới.

**Thử lại và thao tác đồng thời.** Gắn request ID với admin và nội dung lệnh. Gửi lại cùng lệnh trả kết quả đã ghi. Nếu một admin khác đã sửa trạng thái, trả 409 và yêu cầu tải lại hồ sơ. Nếu ghi audit lỗi, rollback cả trạng thái lẫn thu hồi phiên. Đồng bộ hóa phát hành phiên mới với thao tác khóa theo cùng tài khoản, thống nhất thứ tự lấy khóa với các transaction auth/onboarding hiện có. Kiểm tra cả đăng nhập mật khẩu lẫn Google để một phiên chạy đua với lệnh khóa không thể dùng lại sau khi mở khóa.

**Hiệu lực ở game.** Sau thời điểm commit, request game mới dùng cookie cũ nhận 401 từ lớp xác thực. Tab đang mở xử lý 401 của API cần đăng nhập hoặc của heartbeat bằng cách kết thúc màn chơi và quay về đăng nhập. Tab hiển thị và còn mạng có thể phát hiện ở nhịp kế tiếp, khoảng 30 giây cộng thời gian phản hồi. Tab nền kiểm tra khi quay lại. Lỗi mạng và 5xx đi qua luồng thử lại. Kiểm thử gameplay đang chờ phản hồi để màn cũ không tự mở lại sau khi đã thoát.

**Audit.** Lưu ID người thao tác lấy từ phiên, ID người bị tác động, action LOCK/UNLOCK, trạng thái trước/sau, lý do, mốc UTC, request ID và số phiên thu hồi. Tạo chỉ mục theo tài khoản đích và thời gian. Giao diện chỉ đọc nhật ký. Phản hồi tra cứu, audit và lý do không chứa cookie, token, hash mật khẩu hoặc dữ liệu nhạy cảm ngoài mục đích xử lý.

## 6. Lịch triển khai

Ngày 1 có [kế hoạch chi tiết cho Players và Player profile](ADMIN_PLAYER_LOOKUP_AND_PROFILE_PLAN.md), gồm quy tắc tìm kiếm, hai API và ca kiểm thử hồ sơ chỉ đọc.

Khi viết mã, đặt các trang Players, Transactions và Audit log trong `apps/admin-dashboard/src/pages/`, panel hồ sơ trong `panels/`. Truy vấn và lệnh quản trị thuộc `apps/game-server/src/admin/`. Phần thu hồi và xác minh phiên thuộc `auth/`. Game client gửi heartbeat qua `src/api/` và gắn vòng đời gửi với trạng thái đăng nhập, bao gồm giai đoạn tạo nhân vật. [Hướng dẫn cấu trúc dự án](../PROJECT_STRUCTURE.md)

| Ngày | Công việc | Kết quả nghiệm thu cuối ngày |
| --- | --- | --- |
| **1 · Danh sách và hồ sơ** | 1 giờ chốt DTO và các trường UI. 2 giờ truy vấn danh sách, tìm kiếm, phân trang. 2 giờ trang hồ sơ cùng trạng thái chưa tạo nhân vật. 1–2 giờ kiểm thử PostgreSQL và giao diện. | Tra được tài khoản mới bằng email/ID, nhân vật có tên bằng tên, tài khoản cũ thiếu profile bằng ID. Đọc lặp hồ sơ không phát sinh quà, pet, đồ hoặc lịch sử kinh tế. |
| **2 · Giao dịch và nhật ký** | 2 giờ truy vấn danh sách và chi tiết từ ledger. 2 giờ ghép màn tra chung và tab hồ sơ. 2–3 giờ migration AdminAuditLog, định danh lần xác nhận, bộ lọc và kiểm thử phân trang. | Dán mã giao dịch mở đúng người và biên nhận. Một lần Summon trùng cho thấy cả số Prism Stone đã trừ và số mảnh nhận. Tab audit có trạng thái trống hợp lệ. |
| **3 · Khóa/mở an toàn** | 2 giờ cho transaction và xử lý đồng thời. 1 giờ cho hộp xác nhận, lý do, lỗi và cập nhật hồ sơ. 1 giờ cho game xử lý phiên mất hiệu lực. 2–3 giờ kiểm thử hai thiết bị, hai admin, gửi lặp và rollback. | Hai phiên game cũ nhận 401 sau khi khóa. Mở khóa cho phép đăng nhập mới. Nhật ký giữ nguyên qua F5 và mỗi lần thay đổi thành công chỉ có một dòng. |
| **4 · Online và nghiệm thu** | 1 giờ migration và endpoint heartbeat. 1 giờ nối vòng đời tab/phiên. 1–2 giờ truy vấn và thẻ Overview. 2–3 giờ chạy ca tích hợp, UI desktop/mobile và bộ kiểm thử hồi quy. | Đếm đúng một người qua nhiều tab, bao gồm người đang tạo nhân vật. Đóng, mất mạng, khóa, quay lại tab và API gián đoạn cho kết quả đúng hợp đồng. Dashboard giữ số ổn định giữa hai lần đo. |
| **5 · Dự phòng** | Ưu tiên lỗi quyền, phiên, phát quà, số liệu, truy vấn chậm. Kiểm tra migration với dữ liệu cũ, chỉ mục của các bộ lọc, hoàn thiện thông báo tiếng Anh và demo bằng dữ liệu thật. | Diễn tập trọn ca nhận khiếu nại mất Prism Stone → tìm người → đọc biên nhận → kiểm tra nhật ký. Nếu chỉ có 4 ngày, lùi biểu đồ, xuất CSV và hàng đợi Reports sang đợt sau. |

## 7. Bộ ca nghiệm thu trước khi bàn giao

| Ca | Thao tác | Kết quả cần có |
| --- | --- | --- |
| Quyền truy cập | Gọi thẳng các API admin bằng guest, PLAYER, ADMIN. Thử tác động một tài khoản ADMIN. | Guest 401, PLAYER 403, ADMIN được truy cập trong phạm vi cho phép. Đích ADMIN bị từ chối và giữ nguyên trạng thái. |
| Tìm tài khoản | Tạo người mới chưa vào game, người có dòng profile nhưng chưa onboarding, người hoàn tất và dữ liệu cũ thiếu profile. Tìm theo email/ID/tên hợp lệ rồi phân trang. | Tài khoản đủ điều kiện xuất hiện đúng một lần. Trạng thái nhân vật khớp game. `displayName` cũ không được dùng làm tên nhân vật đã xác nhận. |
| Đọc hồ sơ | Chụp số dư, pet, trang bị, PlayerGrant, DailyClaim, ledger và nhịp gần nhất trước khi mở hồ sơ nhiều lần. | Không dòng mới, không đổi số dư hay thời điểm hoạt động. Lần vào Home thực sự sau đó vẫn phát quà theo luật game. |
| Sổ giao dịch | Tra ID cho từng loại ledger. Lọc khoảng ngày, qua trang khi nhiều dòng cùng mốc giờ, thử mã khác người và tài khoản chưa có giao dịch. | Biên nhận thuộc đúng người; tab hồ sơ không lẫn giao dịch người khác. Dòng trừ/cộng đúng trị số, trang rỗng hiện `No transactions`. |
| Khóa đang chơi | Đăng nhập admin và người chơi bằng browser context riêng; mở hai phiên game độc lập. Khóa có lý do, gọi hành động game, mở khóa, phát lại cookie cũ rồi đăng nhập mới. | Cả hai phiên cũ nhận 401 kể cả sau mở khóa; đăng nhập trong thời gian khóa bị từ chối. Phiên mới sau mở khóa thành công. Tab game rảnh tự trở về đăng nhập ở lần kiểm tra tiếp theo. |
| Tính nguyên tử | Gửi lại một lệnh sau lỗi mạng; hai admin dùng cùng phiên bản; mô phỏng ghi audit lỗi; chạy đồng thời login và lock. | Một dòng cho mỗi thay đổi thực tế. Lệnh lỗi không để lại thay đổi một phần. Xung đột hiển thị rõ và kết quả cuối có thể đối chiếu qua audit. |
| Đếm hoạt động | Chạy với đồng hồ kiểm thử. Một tài khoản hai thiết bị, thêm một người ở onboarding, một admin chỉ mở dashboard. Tắt một thiết bị, sau đó tắt cả hai; thử heartbeat hết hạn và thu hồi. | Kết quả ban đầu bằng 2; admin không được tính. Thiết bị còn hoạt động giữ người chơi trong số đếm. Rơi khỏi cửa sổ sau 120 giây kể từ nhịp cuối; phiên không hợp lệ bị loại ngay tại lần đo. |
| Giao diện và sự cố | API số liệu trả 500, thử lại, ẩn/hiện tab. Mở trên desktop và màn hình 390 px. | Phân biệt số 0 thật với dữ liệu thiếu/cũ. Không nháy số, nhảy dòng đang đọc hoặc tạo thêm timer sau chuyển trang. Các nhãn, lỗi, hộp xác nhận, thông báo và tên truy cập đều bằng tiếng Anh. |

Chạy build dashboard, game và server; chạy kiểm thử schema, auth và database trên DB kiểm thử riêng. Bổ sung ca Playwright cho hành trình liên ứng dụng, dùng context riêng cho admin và từng phiên người chơi do cookie trên localhost dùng chung giữa các cổng.
