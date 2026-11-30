# Kế hoạch làm lại trang quản trị Gemora

**Mốc lập kế hoạch 30/11/2026.** Phạm vi đề xuất cho một người làm toàn thời gian trong 4 ngày, có thể thêm ngày thứ 5. Đánh giá hiện trạng dựa trên mã nguồn đang làm việc. Lịch giả định PostgreSQL, migration hiện có và đăng nhập game chạy được trên môi trường demo.

## 1. Hiện trạng

| Màn đang có | Thao tác hiện tại | Quyết định đề xuất |
| --- | --- | --- |
| Overview | Tổng người chơi, số trận thắng/thua, tỷ lệ thắng và trận gần đây theo 7/30 ngày. Khoảng thời gian tính từ một mốc cố định trong dữ liệu mẫu. | Giữ bố cục thẻ và bảng. Thay số mẫu bằng số tài khoản, phiếu hỗ trợ và trạng thái dịch vụ thực đo. |
| Players | Tìm theo ID, tên hoặc email, lọc trạng thái, mở chi tiết, xác nhận khóa/mở. Có 6 tài khoản mẫu. | Giữ giao diện tra cứu. Dùng hồ sơ thật và thực thi khóa qua server. |
| Heroes | Sửa tên, hệ, vai trò và trạng thái nháp/đã phát hành của 6 hero mẫu. | Pet sở hữu xuất hiện trong hồ sơ người chơi. Công cụ sửa định nghĩa pet thuộc giai đoạn quản trị nội dung. |
| Stages | Xem thứ tự, sửa tên, loại ải, vàng thưởng và trạng thái của 5 ải mẫu. | Hiển thị tiến độ Adventure đã được server xác nhận. Đưa biên tập ải sang giai đoạn quản trị nội dung. |
| Battle log | Xem 8 trận mẫu, lọc thắng/thua/bỏ trận, xem số lượt và thời gian. | Chỉ đưa nhật ký trận vào menu vận hành khi backend đã ghi kết quả đủ tin cậy. |

Toàn bộ 5 màn lấy dữ liệu từ fixture. Khóa tài khoản và sửa nội dung chỉ tác động đến state của React cho đến khi tải lại trang. Tài khoản “Admin demo” và bộ chọn loading/empty/error phục vụ xem thử giao diện. Dashboard chưa gọi API, chưa có đăng nhập quản trị, hộp phản ánh hoặc trang tình trạng server. [Màn hình và xử lý thao tác](../../apps/admin-dashboard/src/App.tsx) · [Bộ dữ liệu mẫu](../../apps/admin-dashboard/src/data.ts)

| Backend hiện có | Giá trị đối với trang quản trị |
| --- | --- |
| User có vai trò PLAYER/ADMIN, trạng thái ACTIVE/LOCKED và phiên bằng cookie HttpOnly. Auth kiểm tra trạng thái khi đăng nhập và xác minh phiên. | Dùng lại đăng nhập và kiểm tra phiên. Bổ sung kiểm tra vai trò trên mọi API admin và cách cấp ADMIN ngoài luồng đăng ký công khai. |
| PlayerProfile có tên nhân vật, trạng thái tạo nhân vật và số ải mở đầu đã vượt. Có pet, đội, trang bị, ví Gold/Prism Stone, giao dịch, kết quả triệu hồi và thư. | Đủ nguồn cho hồ sơ hỗ trợ và đối chiếu giao dịch. Hiển thị riêng tài khoản chưa đặt tên nhân vật. Đọc bằng truy vấn quản trị vì một số API của game có tác dụng phụ như cấp quà ngày, pet hoặc trang bị. |
| Campaign lưu BattleStart cùng đội hình khi bắt đầu. Khi hoàn thành, server có thể xác minh nước đi và cập nhật openingCleared. Lượt bắt đầu cũ có thể bị dọn sau 24 giờ khi người đó bắt đầu trận tiếp. | Dùng openingCleared để xem tiến độ. Muốn tính tỷ lệ thắng cần lưu thêm kết quả cuối trận, xác định tập trận được tính và mốc bắt đầu thu thập. |
| GET /api/v1/health kiểm tra API. GET /api/v1/health/ready kiểm tra PostgreSQL và các bảng cần thiết, có thể trả 503. | Có thể dựng màn tình trạng dịch vụ ngay. Hai API phản ánh thời điểm kiểm tra, chưa cung cấp lịch sử uptime. |

Các controller hiện được đăng ký qua AuthModule, PlayersModule và HealthController. Các API game chủ yếu phục vụ chủ tài khoản ở `/players/me`. Schema chưa có bảng phiếu hỗ trợ, audit quản trị hoặc kết quả đầy đủ cho từng trận. [Schema hiện hành](../../apps/game-server/prisma/schema.prisma) · [Module đã đăng ký](../../apps/game-server/src/app.module.ts) · [Luồng Campaign và Home](../../apps/game-server/src/players/players.module.ts) · [Hai phép kiểm tra dịch vụ](../../apps/game-server/src/health.controller.ts)

## 2. Tham khảo cách vận hành game

| Thực hành công khai | Áp dụng cho Gemora |
| --- | --- |
| PlayFab Game Manager cho phép tìm một người chơi rồi xem đăng nhập, tiền tệ, kho đồ và lịch sử xử lý tài khoản ngay từ hồ sơ. Khi khóa có lý do và các phiên hiện tại mất hiệu lực. [Player details](https://learn.microsoft.com/en-us/xbox/playfab/player-progression/player-data/player-details) · [Player bans](https://learn.microsoft.com/en-us/xbox/playfab/player-progression/player-data/player-bans) | Lấy hồ sơ làm nơi điều tra. Từ một phiếu mất vật phẩm, admin mở đúng người, đối chiếu giao dịch rồi ghi kết quả. Khóa tài khoản là một thao tác riêng, phải có lý do. |
| Riot Mobile đặt Help & Feedback trong Settings, cho người gửi chọn nhóm tính năng và mô tả lỗi. [Hướng dẫn của Riot](https://support.riotgames.com/en-us/riot/apps/riot-mobile-technical-help) | Thêm “Gửi phản ánh” ngay trong Home → Settings. Game tự gắn người gửi và màn hình liên quan để giảm thao tác nhập. |
| Trang trạng thái VALORANT của Riot phân biệt sự cố đang ảnh hưởng và sự cố đã đóng, ghi thời gian và nền tảng bị ảnh hưởng. [Riot Games Service Status](https://status.riotgames.com/?product=valorant) | Tách tín hiệu API/DB tự động khỏi ghi nhận sự cố thủ công. Làm phép đo trước, bổ sung thời gian xảy ra, phạm vi và lịch sử xử lý ở giai đoạn sau. |

## 3. Bố cục và chức năng của bản 4 ngày

Tái sử dụng React/Vite, thanh điều hướng, bảng, bộ lọc và hộp xác nhận hiện có. Thanh bên có bốn mục. Trên màn hình hẹp, danh sách ưu tiên ID/tên/trạng thái và mở chi tiết khi chạm. Bản vận hành hiển thị thời điểm cập nhật, trạng thái trống và lỗi dựa trên phản hồi thực của API.

| Mục | Nội dung trên màn hình | Thao tác chính |
| --- | --- | --- |
| Tổng quan | Tổng tài khoản PLAYER, số đang khóa, số phiếu mới/đang xử lý, trạng thái API và DB. Danh sách phiếu mới nhất bên dưới. | Bấm thẻ để mở danh sách đã lọc. Đưa sự cố kết nối lên đầu trang. |
| Người chơi | Tìm theo ID tài khoản, tên nhân vật hoặc email chính xác. Danh sách có phân trang và bộ lọc trạng thái. Hồ sơ hiển thị ngày tạo, tiến độ mở đầu, đội pet, hai số dư và giao dịch gần nhất. | Từ hồ sơ mở phiếu liên quan, xem giao dịch, khóa/mở với xác nhận và lý do. Chỉ đọc ví, pet và vật phẩm. |
| Phản ánh | Hàng đợi mặc định hiển thị phiếu mới và đang xử lý. Mỗi dòng có mã, người gửi, loại, thời điểm và trạng thái. Chi tiết có mô tả, ngữ cảnh, liên kết hồ sơ và lịch sử xử lý. | Nhận xử lý, đối chiếu, đóng với kết luận. Người gửi xem được mã và trạng thái phiếu của mình trong game. |
| Tình trạng server | Hai dòng Game API và PostgreSQL, kèm thời điểm kiểm tra và thời gian phản hồi từ trình duyệt tới endpoint. | Làm mới thủ công hoặc tự kiểm tra mỗi 30 giây khi trang đang mở. Phân biệt API trả lời nhưng DB chưa sẵn sàng với trình duyệt mất kết nối tới API. Khi ấy trạng thái DB là “Chưa xác định”. |

**Định nghĩa chỉ số.** Tổng người chơi đếm User có role PLAYER, gồm cả người chưa hoàn tất tạo nhân vật. Số đang khóa lọc thêm status LOCKED. Phiếu tồn đếm theo trạng thái hiện hành. Nhãn “online”, tỷ lệ thắng và uptime theo tháng cần nguồn đo riêng trước khi đưa lên trang tổng quan.

**Một ca hỗ trợ điển hình.** Người chơi gửi “Đã trừ Prism Stone sau khi triệu hồi nhưng không thấy pet mới”. Admin mở mã phiếu, kiểm tra giao dịch SUMMON, số đá đã trừ, loài pet và cờ trùng. Nếu là pet trùng, admin đối chiếu số mảnh được cấp, ghi kết luận và đóng phiếu. Nếu dữ liệu mâu thuẫn, admin giữ phiếu ở “Đang xử lý” để điều tra. Đây là ca demo có thể dựng bằng dữ liệu phát sinh từ luồng triệu hồi thật.

## 4. Phần kỹ thuật tối thiểu

| Phạm vi | Đầu việc và điều kiện đúng |
| --- | --- |
| Truy cập admin | Dùng đăng nhập email và phiên hiện tại. Cấp một tài khoản ADMIN bằng lệnh nội bộ. Thêm guard kiểm tra ADMIN sau SessionGuard. Admin Vite đang chạy cổng 8081, thiếu proxy /api. Thêm proxy và cấu hình origin quản trị tường minh cho các lệnh ghi cần thiết, giữ cấu hình origin của game cho Google callback. Guest nhận 401, PLAYER nhận 403 khi gọi trực tiếp API admin. |
| Nguồn dữ liệu | Bổ sung AdminModule trong game-server. Các GET đọc hồ sơ quản trị bằng Prisma hoặc hàm truy vấn chỉ đọc dùng chung. Số dư thiếu hoặc chưa có giao dịch, chưa tạo nhân vật, tài khoản cũ chưa hoàn tất onboarding đều có trạng thái hiển thị riêng. Không đưa hash mật khẩu hay token vào DTO, che email trên danh sách. |
| Phiếu hỗ trợ | Thêm SupportTicket với ID, userId người gửi lấy từ phiên, loại, mô tả, ngữ cảnh tùy chọn như màn/ải/giao dịch, trạng thái, thời điểm và kết luận. Ba loại đầu tiên là lỗi gameplay, tài nguyên/vật phẩm, góp ý. Luồng Mới → Đang xử lý → Đã đóng. Giới hạn độ dài, tần suất gửi và dùng khóa yêu cầu để bấm lại sau mất mạng vẫn nhận cùng mã. API người chơi chỉ trả phiếu thuộc tài khoản đó. |
| Audit | Thêm AdminAuditLog cho thay đổi trạng thái người chơi và phiếu, có người thao tác, đối tượng, trạng thái trước/sau, lý do và thời điểm. Ghi thay đổi và audit trong cùng transaction. Chỉ cho thao tác khóa trên tài khoản PLAYER. Khi khóa, thu hồi các phiên đang mở. Khi mở lại, người chơi đăng nhập mới. |
| API đề xuất | Dưới /api/v1, bổ sung GET /admin/metrics, GET /admin/players, GET /admin/players/:id, PATCH /admin/players/:id/status, GET /admin/reports, GET /admin/reports/:id, PATCH /admin/reports/:id và GET/POST /players/me/reports. Dùng lại hai health endpoint hiện có. Trả phân trang cho danh sách và giới hạn số giao dịch gần nhất trong hồ sơ. |

Demo hai vai trò bằng hai browser context độc lập vì cookie trên localhost dùng chung giữa các cổng. [Cấu hình Vite của admin](../../apps/admin-dashboard/vite.config.ts) · [Kiểm tra origin và cookie](../../apps/game-server/src/auth/auth.security.ts) · [Quy tắc xác minh phiên](../../apps/game-server/src/auth/auth.service.ts)

## 5. Lịch triển khai và nghiệm thu

| Ngày | Bàn giao | Thử để chốt ngày |
| --- | --- | --- |
| 1 · Kết nối và xác thực | Nối admin với API, thiết lập tài khoản quản trị, guard và khung 4 mục. Làm hai đèn trạng thái API/DB trước để kiểm tra kết nối thật. | Đăng nhập admin và tải lại vẫn vào được. PLAYER gọi cùng API nhận 403, guest nhận 401. Origin của game và luồng đăng nhập hiện tại vẫn hoạt động. |
| 2 · Người chơi | Danh sách, tìm kiếm, hồ sơ với pet/tiến độ/ví/giao dịch gần đây. Migration audit, thao tác khóa/mở có lý do. | Tìm được cả người mới và người đã chơi. Mở hồ sơ nhiều lần không phát quà. Khóa làm mất hiệu lực phiên game đang mở, mở khóa yêu cầu đăng nhập lại, audit tồn tại sau tải lại. |
| 3 · Phản ánh | Migration SupportTicket, form ở Settings, danh sách phiếu của tôi, hàng đợi admin và cập nhật trạng thái có ghi lịch sử. | Hai người chơi thử gửi và đọc phiếu. Admin nhìn thấy đúng người và mở được hồ sơ từ phiếu. Gửi lại cùng yêu cầu tạo một phiếu. Người chơi A chỉ thấy phiếu của A. |
| 4 · Ghép luồng và kiểm thử | Nối số liệu vào Tổng quan, hoàn thiện trạng thái lỗi/trống và chế độ màn hình hẹp. Dành ít nhất nửa ngày cho kiểm thử với DB và hai vai trò. | Chạy hết ca triệu hồi ở trên. Tải lại cả hai phía vẫn đúng. Giả lập ready trả 503 và API không phản hồi, màn hình hiển thị hai tình huống khác nhau. Build admin, game, server và chạy kiểm thử auth, DB, trình duyệt liên quan. |
| 5 · Nếu có | Ưu tiên sửa lỗi còn lại. Khi bản 4 ngày đã đạt, làm **một** cải tiến: trong chi tiết phiếu, tách ô trả lời người chơi khỏi ghi chú nội bộ, hiển thị trả lời tại “Phiếu của tôi”. | Người gửi đọc được lời giải thích cho giao dịch trùng pet. Tài khoản khác không đọc được. Ghi chú nội bộ chỉ xuất hiện phía admin. |

**Nếu chậm trước ngày 4**, rút gọn các trường chi tiết trang Người chơi xuống tên, tiến độ, đội pet, hai số dư và một danh sách giao dịch ngắn. Giữ đủ luồng gửi → xác minh → xử lý, kiểm tra quyền và audit. Dành ngày 5 để hoàn thiện các tiêu chí còn thiếu trước khi nhận phần mở rộng.

## 6. Lộ trình sau đợt 4–5 ngày

| Giai đoạn | Nội dung | Phụ thuộc để mở |
| --- | --- | --- |
| Điều tra trận đấu | Lưu kết quả cùng battleId, người chơi, ải, phiên bản luật và thời điểm. Bổ sung luồng kết thúc/thoát, chống ghi trùng, quy ước lượt mất kết nối. Sau đó mở Battle log chỉ đọc và thống kê theo giai đoạn có thu thập. | Server và client thống nhất vòng đời trận. Xác định cách phân biệt hoàn tất, thất bại, bỏ cuộc và chưa biết kết quả. |
| Quản trị nội dung | Danh mục pet/ải từ nguồn mà game thực sự đọc, rồi thêm nháp → kiểm tra → so sánh → phát hành theo phiên bản. Cho trận đang diễn ra tiếp tục dùng phiên bản đã chốt. | Chốt nguồn định nghĩa dùng chung cho game-core, client và server. Các mục Hero, Stage, Battle log trong PRD vẫn cần nghiệm thu riêng. [PRD, mục 30–32](../gameplay/PRD.md) |
| Vận hành dịch vụ | Nhật ký sự cố với thời điểm bắt đầu/kết thúc và phạm vi ảnh hưởng, sau đó mới mở thông báo bảo trì, đo lịch sử uptime và cảnh báo. | Muốn phát hiện cả lúc API ngừng chạy phải có bộ đo độc lập hoạt động khi quản trị viên đóng trình duyệt. |
| Vận hành cộng đồng và kinh tế | Khi có PvP/chat, bổ sung tố cáo người chơi khác, đối tượng bị tố cáo và bằng chứng. Khi cần bồi hoàn, ghi sổ giao dịch có lý do, chống cấp trùng và truy được phiếu gốc. | Có tương tác giữa người chơi, chính sách xử lý, hoặc nhu cầu bồi hoàn thực tế. |

**Quyết định trước khi viết mã.** Hướng vận hành trên cho phép demo trọn ca hỗ trợ bằng dữ liệu thật trong 4 ngày và đáp ứng trực tiếp yêu cầu người chơi, server, phản ánh. Nếu đợt chấm yêu cầu bắt buộc publish Hero/Stage theo PRD, phương án ưu tiên nội dung sẽ dành thời gian cho lưu phiên bản và nối game đọc bản đã phát hành, đồng thời phải thu hẹp phần hỗ trợ. Khuyến nghị chọn hướng vận hành cho đợt này và xác nhận riêng mốc nghiệm thu nội dung.
