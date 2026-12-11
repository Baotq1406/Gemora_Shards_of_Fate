# Gateway Gemora trên staging và public beta

`Cloudflare → cloudflared → NGINX 127.0.0.1:8088 → NestJS 127.0.0.1:3000`

Cấu hình dành cho NGINX, cloudflared và NestJS chạy cùng máy Linux. Khi phát triển trên Windows, Vite tiếp tục chuyển tiếp `/api` như trước. [Kế hoạch kiểm tra và mở rộng](../../docs/backend/API_GATEWAY_AUDIT_PLAN.md).

## Cài trên staging

1. Build game client và admin bằng `npm run build:ui`. Chép nội dung từng thư mục `dist` vào `/srv/gemora/game` và `/srv/gemora/admin`. Build backend bằng `npm run build:server`. Dùng PostgreSQL và tài khoản staging riêng.
2. Sửa hai hostname trong `nginx.conf` và bản sao của `cloudflared.example.yml`. Đặt `api-limits.conf` tại `/etc/nginx/gemora/api-limits.conf` và cấu hình chính tại `/etc/nginx/gemora/nginx.conf`. Cần NGINX có mô-đun HTTP Real IP và hỗ trợ `limit_req_dry_run`, `limit_conn_dry_run`. Duy trì thư mục log và quyền ghi phù hợp với dịch vụ NGINX.
3. Cấu hình môi trường NestJS bên dưới và kiểm tra bằng `curl -fsS http://127.0.0.1:3000/api/v1/health/ready` trực tiếp trên máy chủ. Cập nhật Google OAuth redirect URI theo domain staging nếu bật Google Login.
4. Chạy `nginx -t -c /etc/nginx/gemora/nginx.conf` trước khi khởi động hoặc reload dịch vụ dùng file này. Kiểm tra `curl -fsS -H 'Host: game.example.com' http://127.0.0.1:8088/api/v1/auth/providers` trả JSON.
5. Tạo named tunnel và hostname DNS tương ứng trong Cloudflare. Điền UUID và đường dẫn file credentials ở máy chủ, chạy `cloudflared tunnel ingress validate` với cấu hình đã chọn. Đặt hai hostname chỉ đi qua tunnel. Bật chuyển hướng HTTPS và các chính sách WAF phù hợp gói đang dùng. Bỏ cache toàn bộ đường dẫn `/api` và `/api/*`. Nếu dùng challenge, thử cả POST từ game và Google callback trên trình duyệt để xác định ngoại lệ cần thiết.
6. Kiểm tra firewall chặn truy cập từ Internet vào 3000, 8088 và PostgreSQL. Cấu hình mẫu tin `CF-Connecting-IP` chỉ từ socket loopback dành cho cloudflared. Khi đổi topology, cập nhật danh sách nguồn proxy được tin cậy và thử lại từng đường vào trước khi mở public.

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=3000
APP_ORIGIN=https://game.example.com
ADMIN_ORIGIN=https://admin.example.com
GOOGLE_REDIRECT_URI=https://game.example.com/api/v1/auth/google/callback
API_DOCS_ENABLED=false
API_TRUSTED_PROXIES=127.0.0.1
API_IP_REQUESTS_PER_MINUTE=180
API_ACCOUNT_LIMIT_MODE=observe
API_TRAFFIC_LOGS=true
```

## Kiểm tra qua hostname HTTPS

| Thử | Kết quả |
| --- | --- |
| Mở game, Bag và các asset WebP | Game và asset tải được. Request API đi cùng origin của game. |
| Gọi `/api/v1/health/ready` và `/api/docs` từ cả hai hostname | Trả 404. Probe readiness trực tiếp qua loopback vẫn trả 200 khi DB sẵn sàng. |
| Mở Service Status trong Admin | Đăng nhập admin thấy trạng thái API và PostgreSQL. Request readiness admin thiếu phiên trả 401, tài khoản thường trả 403. |
| Login, logout và callback Google | Cookie phiên Secure, HttpOnly. Origin hợp lệ hoạt động ở từng hostname. Logout làm phiên hiện tại hết hiệu lực. |
| Dùng hai kết nối thật và cùng Wi-Fi | Các IP thật có ngân sách riêng. Người cùng Wi-Fi đều chơi được trong kịch bản tải mục tiêu. So khớp request ID giữa các log và xác nhận giới hạn theo tài khoản. |
| Retry Summon với cùng khóa trên DB test | Kết quả và biên nhận giữ nguyên. Số dư và pity chỉ thay đổi một lần. Kiểm tra tương tự với cùng battle ID và thư thưởng. |

Chạy `npm run test:traffic -w @gemora/game-server` và `npm run test:docs` cho hồi quy HTTP. Bộ auth và database cần `TEST_DATABASE_URL` trỏ tới database riêng có hậu tố `_test` đã áp dụng migration. Thực hiện tải hỗn hợp 10, 25, 50 rồi 100 người dùng mô phỏng theo kế hoạch trên staging riêng. So sánh độ trễ theo route, tỷ lệ 429/5xx, thời gian chờ kết nối và khóa DB. Giới hạn đề xuất chưa đại diện cho công suất thực nghiệm.

## Bật rate limit theo từng lớp

- NestJS luôn áp dụng hạn mức chung theo IP và hạn mức đăng nhập theo IP/email. Hạn mức chung mặc định 180/phút mới áp dụng cho toàn API. Tăng `API_IP_REQUESTS_PER_MINUTE` theo dữ liệu nếu người chơi cùng Wi-Fi bị chặn nhầm. Readiness trực tiếp và liveness vẫn dùng được khi hạn mức IP hết.
- Giới hạn thao tác theo tài khoản mặc định ở `observe`. Log JSON `api_request` có `accountLimit` khi một thao tác chạm ngưỡng đề xuất. Sau khi kiểm tra kịch bản lên đồ, nhận thư, Summon ×10 và PvE, chuyển `API_ACCOUNT_LIMIT_MODE=enforce`. Có thể quay về `observe` nếu chặn nhầm. Probe admin có giới hạn bắt buộc riêng.
- NGINX ghi nhận vượt ngưỡng tại `gemora-access.log` qua hai trường `rate` và `connectionLimit`. Sau khi xác nhận false positive, chuyển hai lệnh `limit_req_dry_run` và `limit_conn_dry_run` sang `off` rồi reload. Gateway trả JSON 429 với thời gian đợi gợi ý một giây. NestJS trả số giây còn lại tính theo bộ đếm của nó.
- Dùng log rotation. Với 429 từ NestJS, trường `rateLimit` ghi nhóm giới hạn. Log ứng dụng và access log NGINX bỏ URL đầy đủ, query string, cookie, email và nội dung request. Giữ error log của gateway ở mức `crit` và kiểm soát quyền truy cập. Dùng request ID và thời lượng để nối hai lớp.

Gateway dùng một NestJS phía sau. Khi mở rộng số bản chạy NestJS, cần giải quyết bộ đếm dùng chung và OAuth chờ callback trước lúc bật cân bằng tải. Trình duyệt hiện có timeout 15 giây. Nếu kết nối mất sau khi server đã commit, retry bằng khóa cũ hoặc kiểm tra biên nhận để tránh tiêu tài sản thêm.
