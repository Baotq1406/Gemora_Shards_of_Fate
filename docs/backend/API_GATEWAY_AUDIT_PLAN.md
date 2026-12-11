# Gemora · Kế hoạch kiểm tra API Gateway và chống spam

Ngày 06/12/2026 · Mốc kiểm tra ban đầu `fffa7b1`. Phương án B đã có cấu hình và mã nguồn trong repo. Xem [hướng dẫn triển khai và nghiệm thu](../../deploy/gateway/README.md).

## 1. Quyết định đề xuất

Khi mở game ra Internet, dùng dịch vụ chống DDoS ở biên và một reverse proxy làm gateway mỏng. Nếu nền tảng hosting đã cung cấp đủ chức năng proxy, dùng luôn dịch vụ đó. Giữ cookie phiên của NestJS. Ưu tiên sửa cách đếm request và kiểm tra địa chỉ IP trước khi tăng số bản chạy.

| Phương án | Phù hợp khi | Đánh đổi |
| --- | --- | --- |
| A. Vite proxy và NestJS | Phát triển trên máy cá nhân | Dễ chạy. Chưa đánh giá được đường đi thực qua CDN, firewall và proxy. |
| **B. Dịch vụ chống DDoS + proxy có sẵn hoặc NGINX + NestJS** | **Bản thử nghiệm công khai đầu tiên** | Lọc sớm, giữ nguyên API và cơ chế đăng nhập. Phải cấu hình IP nguồn, kiểm soát đường vào máy chủ và theo dõi chặn nhầm. Một proxy tự quản trên một máy vẫn là điểm lỗi đơn. |
| C. Cân bằng tải + nhiều gateway độc lập + nhiều backend | Cần duy trì dịch vụ khi mất một máy hoặc có số liệu chứng minh cần thêm công suất | Có dự phòng nếu tách miền lỗi. Phải đồng bộ chính sách, trạng thái dùng chung và kiểm tra giới hạn kết nối DB. |

**JWT là quyết định riêng.** Session hiện có cho phép kiểm tra ngay việc đăng xuất, khóa tài khoản và đổi quyền ở request kế tiếp. Đổi lại, mỗi lần xác thực token đúng định dạng cần tra DB. Chỉ cân nhắc JWT ngắn hạn nếu nhiều dịch vụ cần xác minh độc lập hoặc đo được đây là nút thắt. Khi đó phải thiết kế vòng đời khóa, kiểm tra chữ ký, thuật toán, issuer, audience, thời hạn và cơ chế thu hồi trước hạn.

## 2. Đã kiểm tra trên máy cục bộ

Dùng Node 24.22.1, biên dịch bằng TypeScript rồi chạy `node --test` trên bản biên dịch của [api-docs.test.ts](../../apps/game-server/test/api-docs.test.ts). Cả hai test đều đạt. Lệnh qua `tsx` gặp lỗi hệ thống `uv_os_get_passwd`. Các phép thử bổ sung bên dưới chạy hai ứng dụng NestJS A và B cùng tiến trình, cổng loopback riêng, thay Prisma bằng đối tượng giả lập. Phép thử OAuth dùng URL giả và callback hủy, không gọi Google. Đây là kiểm tra hành vi, chưa đo thông lượng hay khả năng chịu DDoS.

| Phép thử | Kết quả quan sát | Việc cần xử lý |
| --- | --- | --- |
| Gọi `GET /api/v1/auth/providers` từ cùng IP, luân phiên hai giá trị `X-Forwarded-For` do client gửi | 180 lần trả 200, lần 181 trả 429 với `Retry-After: 900`. B vẫn trả 200. | Cửa sổ chung chỉ 60 giây. Trả đúng số giây còn lại và kiểm tra lại khi đặt sau proxy. |
| Luân phiên `players/me/home` và `players/me/economy/mail/status` khi chưa đăng nhập trên A mới | 180 lần trả 401, lần 181 trả 429. Cùng IP vẫn nhận 401 ở `auth/me`, `admin/me` và `players/me/home` trên B. | Hạn mức mang tên `all` đang tách theo nhóm module và bản chạy. Không lấy 180/phút làm trần cho toàn API. |
| Gửi login thiếu mật khẩu với cùng email, sau đó gọi Google start khi provider tắt | Login lần 11 trả 429. Tổng lượt nhóm auth thứ 40 trả 503 do provider tắt, lượt 41 trả 429. JSON vượt 16 KiB trả 413. | Đang đếm yêu cầu, bao gồm dữ liệu sai. Kiểm tra tình huống nhiều người dùng chung IP và tránh khóa oan một email. |
| Tạo yêu cầu Google trên A, gửi callback hủy với cùng state và cookie qua B, rồi A, rồi lặp lại trên A | B trả `google_failed`, A nhận đúng `google_cancelled`, phát lại trên A trả `google_failed`. | Lưu trạng thái chờ dùng chung trước khi phân phối OAuth qua nhiều backend. Giữ ràng buộc trình duyệt, phiên và tính dùng một lần. |
| Gọi `health/ready` sau khi chạm giới hạn | Vẫn trả 200, gọi 4 truy vấn và 1 hàm kiểm tra schema trên Prisma giả. | Giới hạn truy cập vào probe có truy vấn DB. Giữ đường kiểm tra hợp lệ cho [trang trạng thái admin](../../apps/admin-dashboard/src/service-status/ServiceStatusPage.tsx). |

Các điểm đối chiếu trong mã nguồn

- [AuthSecurity](../../apps/game-server/src/auth/auth.security.ts) dùng Map trong từng instance, tối đa 10.000 khóa mỗi Map. Quy tắc auth đang dựa vào tên hàm. Khi tách bộ đếm, gắn chính sách rõ ràng theo route và kiểm thử độ phủ.
- [AuthService](../../apps/game-server/src/auth/auth.service.ts) dùng cookie ngẫu nhiên `gemora_session`, tra hash trong PostgreSQL. Google lưu yêu cầu chờ 5 phút trong RAM. [AdminGuard](../../apps/game-server/src/admin/admin.guard.ts) kiểm tra vai trò hiện tại.
- [API error filter](../../apps/game-server/src/api/api-error.filter.ts) ghi cố định 900 giây. [HTTP client](../../apps/game-client/src/api/http.ts) có thông báo 429 nhưng chưa đọc thời gian chờ. Client timeout sau 15 giây, bằng timeout giao dịch Summon ở [controller](../../apps/game-server/src/players/economy.controller.ts). Cần thử trường hợp máy chủ đã commit nhưng client mất phản hồi.
- [Economy](../../apps/game-server/src/players/economy.ts) khóa hồ sơ, dùng giao dịch và khóa yêu cầu. [PvE](../../apps/game-server/src/players/players.module.ts) kiểm tra lại trận trong giao dịch. [Prisma](../../apps/game-server/src/database/prisma.service.ts) đặt tối đa 5 kết nối mỗi pool. Đo thời gian chờ khóa, số pool và kết nối thực trước khi tăng replica.

## 3. Ranh giới trách nhiệm của phương án B

| Thành phần | Nhiệm vụ |
| --- | --- |
| CDN, WAF và chống DDoS | Hấp thụ lưu lượng lớn trước đường truyền máy chủ. Cache asset công khai, bỏ qua cache với API cá nhân và OAuth. Dùng tunnel hoặc hạn chế đường vào origin để tránh truy cập thẳng. |
| Reverse proxy | Định tuyến theo host và path, giới hạn kết nối, kích thước body, tốc độ theo IP và thời gian chờ. Chuẩn hóa IP qua các proxy tin cậy, ghi request ID. Không tự gửi lại POST có thể thay đổi tài sản. |
| NestJS trước xác thực | Giới hạn IP dùng chung, lọc Origin và JSON như hiện tại, bảo vệ chi phí xác minh mật khẩu và truy vấn session. Chỉ tin proxy đã khai báo, bỏ header danh tính từ client. |
| NestJS sau xác thực | Giới hạn theo `userId` đã xác minh và nhóm thao tác, kiểm tra quyền admin và sở hữu tài sản. Giữ luật pity, thanh toán, phần thưởng và xác minh PvE tại backend. |
| PostgreSQL | Nguồn dữ liệu chuẩn cho phiên, số dư, lịch sử và biên nhận. Hạn mức request không thay thế ràng buộc giao dịch. |

**Thêm gateway và thêm backend là hai quyết định khác nhau.** Hai gateway cùng trỏ vào một NestJS không làm phân tán OAuth trong NestJS. Hạn mức cục bộ trên từng gateway vẫn độc lập. Khi có nhiều backend, dùng kho chung cho hạn mức cần chính xác toàn cụm và trạng thái OAuth. Có thể dùng Redis với bộ đếm nguyên tử có TTL và thao tác kiểm tra rồi tiêu thụ state một lần. Tránh ghi Redis cho từng asset. Không phụ thuộc vào sticky session để đảm bảo tính đúng khi máy hỏng.

## 4. Kế hoạch thực hiện và nghiệm thu

### P0 · Đo đường đi thật và sửa các lỗi độc lập với hạ tầng

1. Lập danh sách host game, host admin, proxy, cổng public, nguồn probe, callback Google và nơi kết thúc TLS trên staging. Kiểm tra firewall từ ngoài. Giữ API cùng origin với từng giao diện. Không mở trực tiếp cổng NestJS hoặc PostgreSQL ra Internet.
2. Đo lượt gọi theo mẫu route, độ trễ p50/p95/p99, 429 theo nguyên nhân, 5xx, CPU, độ trễ event loop, hàng đợi kết nối và thời gian chờ khóa. Không ghi cookie, token, mật khẩu, mã OAuth, email hay body vào log. Tránh gắn ID từng người chơi vào nhãn metrics.
3. Dùng một dịch vụ đếm chung trong mỗi ứng dụng để các guard cùng nhìn thấy hạn mức IP. Tách chính sách nhóm route khỏi trạng thái đếm. Trả 429 kèm thời gian còn lại, cho phép client hiển thị thời gian chờ. Kiểm tra cả lỗi do proxy sinh ra. Giữ giới hạn cũ trong lúc đo.
4. Chặn truy cập công khai tới readiness chi tiết. Cho phép probe nội bộ và cung cấp kết quả có kiểm soát cho admin đã xác thực. Xác nhận Swagger tắt ở production.

### P1 · Thử các chính sách trên staging

Các số dưới đây là **giả thuyết để ghi nhận trước khi chặn**. Đo cả trường hợp Wi-Fi trường học, quán game và mạng di động dùng chung IP. Giữ trần IP đủ rộng cho nhiều người, ưu tiên hạn mức tài khoản để phân biệt người chơi. Không cộng gộp tất cả thao tác vào cùng một hạn mức thấp.

| Nhóm | Mức thử ban đầu | Kiểm tra hành vi hợp lệ |
| --- | --- | --- |
| Login, register và OAuth | Đối chiếu mức hiện tại 40 lần/15 phút/IP và login 10 lần/15 phút/email | Nhiều người cùng Wi-Fi, đăng nhập lại, callback và liên kết Google. Đánh giá tách ngân sách callback để đăng nhập đã bắt đầu vẫn hoàn tất được. |
| Home, Bag, Mail, lịch sử | 120 yêu cầu/phút/tài khoản, cho phép 15 yêu cầu liên tiếp | Vào sảnh, mở nhiều tab và phân trang liên tục. |
| Summon | 12 yêu cầu/phút/tài khoản, cho phép 2 yêu cầu liên tiếp | Một lần ×10 là một request. Đo chi phí ×1 và ×10 riêng, kể cả khi bỏ qua hoạt ảnh. |
| Forge, Exchange, Feed | 60 yêu cầu/phút/tài khoản cho mỗi nhóm, cho phép 5 liên tiếp | Nâng nhiều cấp hoặc tháo nhiều món liên tục. |
| Nhận quà và thư | 30 yêu cầu/phút/tài khoản, cho phép 10 liên tiếp | Nhận nhiều thư khác nhau và thử lại khi mất mạng. |
| PvE start và complete | Thử riêng 20 start và 10 complete/phút/tài khoản | Retry, hoàn thành nhanh, gửi lại cùng trận. Đo chi phí replay trước khi đổi mức. |

### P2 · Ma trận kiểm thử trước khi bật chặn

| Tình huống | Điều kiện đạt |
| --- | --- |
| IP qua CDN và proxy | Hai IP thật được phân biệt. Header tự khai không thay đổi danh tính hoặc hạn mức. Truy cập bỏ qua proxy bị từ chối. |
| Session và phân quyền | Phiên hết hạn, logout, khóa tài khoản bị từ chối ở request tiếp theo. Tài khoản thường không vào admin. Sai Origin trả 403. Không có phản hồi cache chéo tài khoản. |
| Cận ngưỡng và phục hồi | Kiểm tra lượt N, N+1 và sau khi hết thời gian. Lượt vượt trả 429, thời gian chờ phù hợp. Hết hạn thì gọi lại được. Người khác cùng IP vẫn chơi được trong kịch bản tải hợp lệ đã chọn. |
| Trùng giao dịch | Hai phiên gửi cùng `requestKey` chỉ ghi một giao dịch và một lần cập nhật pity. Cùng khóa khác nội dung trả 409. Với hai khóa khác nhau khi chỉ đủ tiền một lần, số dư không âm. |
| PvE và nhận quà | Cùng `battleId`, thư hoặc ngày điểm danh chỉ cấp thưởng một lần. Log trận giả bị từ chối. Khi mất phản hồi, thử lại đúng khóa hoặc tra biên nhận trước khi tạo giao dịch mới. |
| Tải hỗn hợp | Dùng tài khoản giả và DB riêng có hậu tố `_test`. Chạy 10, 25, 50 rồi 100 người chơi ảo nếu còn dư tài nguyên. Mỗi bậc 5 phút, mô phỏng thời gian suy nghĩ và đợt vào sảnh đồng thời. So sánh trước và sau proxy trên cùng hạ tầng. |
| Tiêu chí tải đề xuất | Đặt mục tiêu sơ bộ 0 giao dịch sai, 0 lượt chặn nhầm trong kịch bản hợp lệ, 5xx dưới 0,5%, p95 API đọc dưới 300 ms và ghi dưới 1 giây tại tải mục tiêu. Đo riêng login, replay và ×10. Dừng tăng tải nếu sai dữ liệu, pool cạn kéo dài hoặc 5xx vượt 1% trong 1 phút. Đây chưa phải số liệu thực đo. |

Tái sử dụng các bộ [auth](../../apps/game-server/test/auth.integration.test.ts), [database](../../apps/game-server/test/database.integration.test.ts) và [admin](../../apps/game-server/test/admin-players.integration.test.ts). Kiểm thử tải có giới hạn trên staging, không tạo DDoS trên hệ thống công khai.

### P3 · Điều kiện mở rộng và quay lui

- **Thêm gateway** khi cần bảo trì mà không dừng dịch vụ hoặc đo thấy proxy bão hòa trong khi backend và DB còn dư. Dùng bộ cân bằng tải có dự phòng, kiểm tra mất một gateway vẫn đáp ứng tải mục tiêu. Nhiều tiến trình trên cùng máy không dự phòng được sự cố máy.
- **Thêm backend** khi CPU, hàng đợi hoặc độ trễ NestJS là giới hạn. Nếu DB đang chờ khóa, xử lý truy vấn và giao dịch trước. Kiểm tra cùng tài khoản đi qua A/B vẫn dùng một hạn mức, OAuth bắt đầu ở A hoàn tất ở B đúng một lần và logout có hiệu lực trên cả hai.
- **Lỗi kho dùng chung** phải được thử trước khi phát hành. Đề xuất duy trì trần cục bộ bảo thủ cho đọc, trả 503 có kiểm soát nếu không thể xác minh state OAuth hoặc áp dụng giới hạn bắt buộc với thao tác rủi ro. Không bỏ qua kiểm tra session, quyền hoặc giao dịch.
- **Bật dần** theo nhóm route. Nếu chặn nhầm, đưa riêng quy tắc mới về chế độ ghi nhận, giữ nguyên bảo vệ sẵn có. Khi thử nhiều máy, có thể rút replica mới khỏi bộ cân bằng tải, chờ request đang chạy hoàn tất và đối soát biên nhận.

## Tài liệu tham chiếu

- [Cloudflare DDoS Protection](https://developers.cloudflare.com/ddos-protection/) và [bảo vệ origin](https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/).
- [Express phía sau proxy](https://expressjs.com/en/guide/behind-proxies.html) và [NGINX giới hạn request, burst và dry run](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html).
- [OWASP về phiên và JWT](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html) và [giới hạn tiêu thụ tài nguyên API](https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/).
- [Redis về bộ đếm có TTL và tính nguyên tử](https://redis.io/docs/latest/commands/incr/).
