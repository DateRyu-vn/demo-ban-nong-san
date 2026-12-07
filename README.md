# Nông sản Phù Sa – demo quản lý bán sỉ nông sản

Ứng dụng demo quản lý bán sỉ cám gạo, tấm, gạo: sản phẩm và chỉ tiêu chất lượng, bảng giá theo nhóm khách, kho theo lô, báo giá → đơn hàng (có VAT) → giao và cân → thu tiền gạch nợ nhiều đơn, công nợ.

> **"Nông sản Phù Sa" là công ty giả. Toàn bộ dữ liệu là dữ liệu giả sinh bằng seed.**

**Bản demo:** https://demo-ban-nong-san.vercel.app (trang khách) · https://demo-ban-nong-san.vercel.app/dang-nhap (quản trị, tài khoản demo ở mục [Tài khoản demo](#tài-khoản-demo)).
Dữ liệu tự đưa về ban đầu lúc 3 giờ sáng mỗi ngày. API chạy gói miễn phí nên lần mở đầu sau một lúc không ai dùng có thể chờ 30–60 giây.

## Công nghệ

- Monorepo npm workspaces
  - `apps/api`: NestJS 11 + Prisma 6 (TypeScript), cổng **5100**
  - `apps/web`: Next.js 15 + React 19, cổng **5101**
- PostgreSQL 16 trong Docker, cổng **5544**
- Thiết kế CSDL: [`docs/csdl.md`](docs/csdl.md)
- Kịch bản demo 5 phút + hỏi đáp kỹ thuật: [`docs/kich-ban-demo.md`](docs/kich-ban-demo.md)

## Yêu cầu

- Node.js 22 trở lên, npm 10
- Docker + Docker Compose

## Chạy lần đầu

```bash
cp .env.example .env
```

```bash
npm install
```

```bash
npm run db:up
```

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
npm run dev
```

Sau đó mở:

- Web: http://localhost:5101 (trang công khai), http://localhost:5101/dang-nhap (nhân viên)
- API: http://localhost:5100/api/health (trả về `{"status":"ok","db":"ok",...}`)

`npm run dev` chạy cả API và web cùng lúc. Muốn chạy riêng: `npm run dev:api` hoặc `npm run dev:web`.

## Tài khoản demo

Mật khẩu chung: `PhuSa@2026` (chỉ dùng cho bản demo)

| Email | Vai trò |
|---|---|
| `chu@phusa.test` | Chủ |
| `ketoan@phusa.test` | Kế toán |
| `kinhdoanh@phusa.test` | Kinh doanh |
| `kho@phusa.test` | Kho |

## Trang công khai (khách)

Mở http://localhost:5101 (tự chuyển sang `/vi`). Bản tiếng Anh ở `/en`, nút đổi ngôn ngữ giữ nguyên trang đang xem.

| Trang | Việc |
|---|---|
| `/vi`, `/en` | Trang chủ, giới thiệu, sản phẩm nổi bật |
| `/vi/products`, `/vi/products/cam-lau` | Danh sách theo loại, chi tiết, chỉ tiêu cam kết (béo, tinh bột, ẩm). **Không hiện giá** vì giá sỉ theo nhóm khách |
| `/vi/quote` | Form yêu cầu báo giá (nhập theo tấn) → thành "Yêu cầu báo giá mới" ở trang quản trị |
| `/vi/track` | Tra cứu đơn bằng mã đơn + số điện thoại |

- **Tra cứu đơn an toàn:** phải đúng cả mã đơn và số điện thoại; sai cái nào cũng báo cùng một câu, để người lạ không dò được mã nào có thật. Gửi bằng POST nên số điện thoại không nằm trên URL. Kết quả không trả lại số điện thoại.
- **Form báo giá:** có ô "bẫy" ẩn để chặn bot đơn giản; không tự tạo khách (nhân viên gọi lại, xác minh rồi mới thêm). Khi lập báo giá từ yêu cầu, nếu số điện thoại trùng khách cũ thì hệ thống chọn sẵn khách đó.
- **SEO:** mỗi trang có tiêu đề, mô tả, link chuẩn (canonical) và `hreflang` vi/en; trang sản phẩm có dữ liệu có cấu trúc schema.org; có `/robots.txt` (chặn `/quan-tri`, `/dang-nhap`) và `/sitemap.xml`.
- **Ảnh xem trước khi chia sẻ link** (Zalo, Facebook): ảnh 1200×630 vẽ bằng code (`app/[lang]/opengraph-image.tsx`), không dùng ảnh hay logo của ai. Đặt `SITE_URL` trong `.env` khi triển khai để link tuyệt đối đúng tên miền.
- Chưa có giới hạn số lần gửi form / tra cứu theo IP: sẽ đặt ở reverse proxy khi triển khai (bước 10).

## Giao diện quản trị (web)

Mở http://localhost:5101/dang-nhap, đăng nhập bằng một tài khoản demo ở trên. Màu lấy theo tông xanh lá đậm và vàng lúa; tên, logo, nội dung đều là của công ty giả.

| Trang | Việc chính |
|---|---|
| `/quan-tri` | Tổng quan: yêu cầu báo giá mới, đơn chờ xác nhận / đang giao, phiếu kiểm kê chờ duyệt, công nợ (tổng, quá hạn, sắp đến hạn), tồn thấp |
| `/quan-tri/bao-gia` | Yêu cầu từ web → lập báo giá (nhiều dòng, giá gợi ý theo nhóm khách) → gửi → khách đồng ý thì tạo đơn |
| `/quan-tri/don-hang` | Tạo đơn, xác nhận (kiểm hạn mức, Chủ có thể duyệt vượt), huỷ, phiếu giao kiêm cân xe, hoàn tất, thu tiền cho đơn; tiền hàng, VAT từng dòng, tổng thanh toán |
| `/quan-tri/thu-tien` | Phiếu thu theo khách: chọn khách → nhập số tiền → xem đề xuất gạch nợ FIFO (đơn hạn trả sớm nhất trước) hoặc tự nhập → lưu (Kế toán, Chủ) |
| `/quan-tri/khach-hang` | Danh sách kèm công nợ, chi tiết, thêm / sửa, hạn mức (Chủ) |
| `/quan-tri/san-pham` | Bảng giá hiện hành theo nhóm khách, thêm / sửa sản phẩm, đổi giá có ngày hiệu lực (Chủ) |
| `/quan-tri/kho`, `/kho/lo`, `/kho/kiem-ke`, `/kho/lich-su` | Tồn theo sản phẩm, lô (FIFO, truy xuất đã giao cho ai), nhập lô, kiểm kê và duyệt, lịch sử kho |
| `/quan-tri/bao-cao` | Báo cáo doanh thu, sản lượng theo ngày / tháng / khách / sản phẩm, top khách, công nợ theo tuổi nợ, đơn cần đòi, tồn thấp, **Xuất Excel** (Kế toán, Chủ) |
| `/quan-tri/cai-dat` | Bật / tắt "kiểm kê cần Chủ duyệt", "chặn bán lô quá hạn" (chỉ Chủ) |

Nút và form hiện theo vai trò cho gọn; **quyền thật luôn do API kiểm tra**.

Cách web gọi API:

- Đăng nhập bằng Server Action của Next.js. Token JWT được cất trong **cookie httpOnly** `phusa_token` (JavaScript trên trình duyệt không đọc được, giảm rủi ro bị lấy cắp qua XSS).
- Trang và thao tác chạy phía server của Next ([`apps/web/lib/api.ts`](apps/web/lib/api.ts)): đọc cookie, gắn `Authorization: Bearer` rồi gọi API. Trình duyệt không gọi thẳng API.
- `middleware.ts` chuyển về trang đăng nhập khi chưa có cookie; API trả 401 (hết hạn, bị khoá) cũng chuyển về đăng nhập.
- Tải Excel đi qua route `/quan-tri/bao-cao/xuat` của Next: Next gắn token rồi chuyển tiếp file từ API, nên trình duyệt vẫn không cần biết token.
- Lỗi nghiệp vụ từ API (thiếu hàng, vượt hạn mức, cân lệch…) hiện ngay dưới form, giữ nguyên số đã nhập để sửa.

## Đăng nhập và phân quyền (API)

- `POST /api/auth/login` với `{ "email", "password" }` → `{ accessToken, user }`.
- Các request khác gửi header `Authorization: Bearer <accessToken>`. Token hết hạn sau `JWT_EXPIRES_IN` (mặc định 8 giờ).
- `GET /api/auth/me` → người đang đăng nhập. `GET /api/users` → danh sách nhân viên (chỉ Chủ).
- **Mặc định mọi route đều phải đăng nhập** (guard toàn cục); route công khai gắn `@Public()`.
- Giới hạn vai trò bằng `@Roles('ACCOUNTANT', ...)`. **Chủ luôn được phép.**
- Token chỉ chứa id người dùng; mỗi request guard đọc lại vai trò và trạng thái từ CSDL, nên khoá tài khoản hoặc đổi vai trò có hiệu lực ngay.
- **Giới hạn số lần thử theo IP** (`@nestjs/throttler`): đăng nhập 5 lần/phút, gửi yêu cầu báo giá 5 lần/10 phút, tra cứu đơn 10 lần/phút; quá mức trả 429. Vì trình duyệt chỉ nói chuyện với Next, Next gửi IP thật của người dùng qua header `X-Client-IP` ([client-ip-throttler.guard.ts](apps/api/src/common/client-ip-throttler.guard.ts)). API chỉ tin header này khi nằm trong mạng nội bộ (Docker Compose), hoặc khi yêu cầu kèm đúng khoá `INTERNAL_API_KEY` trong `X-Internal-Key` (API mở ra Internet, như trên Render); người ngoài tự gửi IP giả thì bị bỏ qua.

Thử nhanh:

```bash
curl -s -X POST http://localhost:5100/api/auth/login -H 'Content-Type: application/json' -d '{"email":"chu@phusa.test","password":"PhuSa@2026"}'
```

Mã nguồn: [`apps/api/src/auth`](apps/api/src/auth).

## Các API hiện có

Tiền trả về dạng **chuỗi** (vd `"7200000"`) để không mất chính xác khi qua JSON; khối lượng là số nguyên kg; ngày dạng `YYYY-MM-DD` theo giờ Việt Nam.

| Phương thức, đường dẫn | Việc | Ai được dùng |
|---|---|---|
| `GET /api/products?search=&category=&active=&page=&pageSize=` | Danh sách sản phẩm | Mọi nhân viên |
| `GET /api/products/:id` | Chi tiết + giá đang áp dụng từng nhóm + lịch sử giá | Mọi nhân viên |
| `POST /api/products`, `PATCH /api/products/:id` | Thêm / sửa sản phẩm (không đổi được mã) | Kinh doanh |
| `GET /api/prices/current?date=` | Bảng giá đang áp dụng tại một ngày | Mọi nhân viên |
| `POST /api/prices` | Đợt đổi giá (nhiều dòng, cùng ngày hiệu lực, từ hôm nay trở đi) | Chủ |
| `GET /api/customers?search=&priceGroup=&active=&page=` | Danh sách khách kèm công nợ | Mọi nhân viên |
| `GET /api/customers/:id` | Chi tiết, công nợ, 20 đơn gần nhất | Mọi nhân viên |
| `POST /api/customers`, `PATCH /api/customers/:id` | Thêm / sửa khách (mã tự sinh `KH0031`) | Kinh doanh |
| `PATCH /api/customers/:id/credit` | Đổi hạn mức công nợ, số ngày được nợ (ghi nhật ký) | Chủ |
| `GET /api/stock` | Tồn theo sản phẩm: đang có, đã giữ, quá hạn, **có thể bán**, cờ tồn thấp | Mọi nhân viên |
| `GET /api/lots?productId=&status=in_stock\|expiring\|expired\|empty\|all` | Danh sách lô (FIFO) | Mọi nhân viên |
| `GET /api/lots/:id` | Chi tiết lô, lịch sử kho, đã giao cho khách nào (truy xuất) | Mọi nhân viên |
| `POST /api/lots` | Phiếu nhập lô (mã tự sinh `L-CAM-LAU-261207-0381`) | Kho |
| `POST /api/lots/:id/adjust` | Kiểm kê: nhập số kg đếm được + lý do, tự ghi chênh lệch | Kho |
| `GET /api/stock-movements?lotId=&productId=&type=&from=&to=` | Lịch sử kho | Mọi nhân viên |
| `GET /api/stock-adjustments?status=PENDING` | Phiếu kiểm kê | Mọi nhân viên |
| `POST /api/stock-adjustments/:id/approve` \| `reject` | Duyệt / từ chối phiếu kiểm kê | Chủ |
| `GET /api/settings`, `PATCH /api/settings` | Xem / đổi cài đặt (`adjustmentRequiresApproval`, `blockExpiredLots`) | Xem: mọi nhân viên; đổi: Chủ |
| `GET /api/quote-requests?status=NEW`, `PATCH /api/quote-requests/:id` | Yêu cầu báo giá từ web | Xem: mọi nhân viên; sửa: Kinh doanh |
| `GET /api/quotes`, `GET /api/quotes/:id` | Báo giá | Mọi nhân viên |
| `POST /api/quotes`, `POST /api/quotes/:id/send` \| `accept` \| `reject` | Lập, gửi, khách đồng ý (→ tạo đơn), từ chối | Kinh doanh |
| `GET /api/orders?status=&customerId=&search=&from=&to=`, `GET /api/orders/:id` | Đơn hàng (chi tiết có lô đã giữ, chuyến giao, phiếu thu) | Mọi nhân viên |
| `POST /api/orders` | Tạo đơn trực tiếp (giá mặc định theo bảng giá nhóm khách) | Kinh doanh |
| `POST /api/orders/:id/confirm` `{ overrideCredit? }` | Xác nhận: kiểm hạn mức + giữ hàng FIFO | Kinh doanh; vượt hạn mức: Chủ |
| `POST /api/orders/:id/cancel` `{ reason }` | Huỷ, trả lại hàng đã giữ | Kinh doanh |
| `POST /api/orders/:id/deliveries` | Phiếu giao kiêm phiếu cân (biển số, cân cả xe, xe rỗng, chia theo dòng) | Kho |
| `POST /api/orders/:id/complete` | Hoàn tất: chốt tiền theo cân, đặt hạn trả | Kho |
| `POST /api/orders/:id/payments` | Thu tiền cho một đơn (lối tắt: phiếu thu có một dòng gạch nợ) | Kế toán |
| `GET /api/payments/suggest?customerId=&amount=` | Đơn còn nợ của khách + đề xuất gạch nợ FIFO (chỉ xem) | Kế toán |
| `POST /api/payments` | Phiếu thu theo khách `{ customerId, amount, method, allocations? }`: không gửi `allocations` thì tự gạch FIFO; thu vượt tổng nợ bị từ chối | Kế toán |
| `GET /api/payments?customerId=`, `GET /api/payments/:id` | Danh sách, chi tiết phiếu thu kèm các đơn được gạch | Kế toán |
| `GET /api/reports/sales?from=&to=&groupBy=day\|month\|customer\|product` | Sản lượng, doanh thu theo nhóm + dòng tổng (mặc định đầu tháng đến hôm nay, tối đa 2 năm) | Kế toán |
| `GET /api/reports/debts?dueSoonDays=7` | Công nợ theo tuổi nợ từng khách + đơn quá hạn / sắp đến hạn | Kế toán |
| `GET /api/reports/low-stock` | Sản phẩm tồn "có thể bán" dưới mức tối thiểu | Kế toán |
| `GET /api/reports/export?from=&to=` | File `.xlsx` 8 trang tính (tổng hợp, theo tháng / ngày / khách / sản phẩm, công nợ, đơn cần đòi, tồn thấp) | Kế toán |

Chủ dùng được mọi API.

Quy ước số liệu báo cáo (để mọi báo cáo khớp nhau, viết ở đầu [`reports.service.ts`](apps/api/src/reports/reports.service.ts)):

- Doanh thu, sản lượng ghi nhận khi đơn **hoàn tất**, theo ngày giờ Việt Nam (đơn xong lúc 00:30 ngày 1/12 thuộc tháng 12).
- Sản lượng = số kg giao thực tế theo cân; doanh thu hàng = tổng tiền dòng **chưa thuế**; thuế GTGT và phí vận chuyển tách riêng. Tổng thanh toán = tiền hàng + thuế + vận chuyển.
- Công nợ = tổng tiền (gồm thuế) − đã trả của đơn hoàn tất, cùng công thức với trang khách hàng. Tuổi nợ: chưa đến hạn, đến hạn trong N ngày, quá hạn 1–30, 31–60, trên 60 ngày.
- Theo sản phẩm, một đơn có nhiều sản phẩm được đếm ở nhiều dòng, nên cột số đơn không cộng dồn.
- Excel ghi tiền và kg dạng **số** (không phải chữ), dòng tổng là công thức `SUM` để kế toán tự lọc, sửa, vẽ biểu đồ.
- Các kiểu nhóm là đoạn SQL cố định trong code, không ghép chuỗi người dùng gửi lên.

API công khai (không cần đăng nhập, chỉ trả trường được phép cho khách xem):

| Phương thức, đường dẫn | Việc |
|---|---|
| `GET /api/public/products`, `GET /api/public/products/:slug` | Sản phẩm đang bán, chỉ tiêu cam kết (không có giá, tồn kho) |
| `POST /api/public/quote-requests` | Gửi yêu cầu báo giá `{ contactName, phone, quantityTons, productId?, ... }` |
| `POST /api/public/orders/lookup` | Tra cứu đơn `{ code, phone }` |

## Triển khai miễn phí: Vercel + Neon + Render

```
Trình duyệt ──HTTPS──▶ Vercel (web Next.js) ──HTTPS + khoá nội bộ──▶ Render (API NestJS) ──SSL──▶ Neon (PostgreSQL)
```

Chọn cả ba ở **Singapore** cho gần Việt Nam. Không cần thẻ thanh toán. Đổi lại: gói miễn phí của Render cho API ngủ khi không có ai gọi khoảng 15 phút, lần mở đầu tiên chờ khoảng 30–60 giây (xem việc "Giữ API thức" bên dưới). Hạn mức gói miễn phí các hãng hay đổi, nên xem lại trang giá của họ.

| File | Vai trò |
|---|---|
| [`render.yaml`](render.yaml) | Blueprint của Render: dịch vụ API build từ `apps/api/Dockerfile`, tự sinh `JWT_SECRET`, kiểm tra sống ở `/api/health/live` |
| [`apps/web/vercel.json`](apps/web/vercel.json) | Next.js, chạy ở vùng Singapore (`sin1`) |
| [`.github/workflows/reset-demo.yml`](.github/workflows/reset-demo.yml) | 3 giờ sáng mỗi ngày chạy migration + seed trên Neon (đưa dữ liệu demo về ban đầu); bấm chạy tay được |
| [`.github/workflows/keep-api-awake.yml`](.github/workflows/keep-api-awake.yml) | 7–23 giờ, 10 phút gọi `/api/health/live` một lần cho API khỏi ngủ (không chạm CSDL nên Neon vẫn được nghỉ) |

Các bước (đăng nhập cả ba bằng tài khoản GitHub cho nhanh):

1. **Neon** (neon.tech): tạo project, vùng *AWS Asia Pacific (Singapore)*, Postgres 16. Ở **Connect**, tắt *Connection pooling* rồi chép chuỗi kết nối (dạng `postgresql://...neon.tech/neondb?sslmode=require`). Đây là `DATABASE_URL` (nếu cuối chuỗi có `&channel_binding=require` mà Prisma báo lỗi kết nối thì bỏ phần đó đi).
2. Tạo một khoá nội bộ dùng chung cho Render và Vercel: `openssl rand -hex 32`.
3. **Render** (render.com): *New → Blueprint* → chọn kho này. Điền `DATABASE_URL`, `INTERNAL_API_KEY` (khoá ở bước 2), `WEB_ORIGIN` (tạm để `https://example.com`, sửa sau bước 4). Đợi build xong, API tự chạy migration khi khởi động. Chép địa chỉ dạng `https://phusa-api-xxxx.onrender.com`, mở thử `/api/health` thấy `"db":"ok"` là được.
4. **Vercel** (vercel.com): *Add New → Project* → chọn kho này, **Root Directory = `apps/web`**. Thêm biến môi trường:
   - `API_URL` = `https://phusa-api-xxxx.onrender.com/api`
   - `INTERNAL_API_KEY` = khoá ở bước 2
   - `SITE_URL` = địa chỉ Vercel cấp, vd `https://phusa-demo.vercel.app` (sửa xong bấm *Redeploy* để trang dựng sẵn nhận địa chỉ mới)
   Rồi quay lại Render sửa `WEB_ORIGIN` thành địa chỉ này.
5. **GitHub** → *Settings → Secrets and variables → Actions*:
   - Secret `DATABASE_URL` = chuỗi Neon ở bước 1. Vào tab *Actions* → "Đưa dữ liệu demo về ban đầu" → *Run workflow* để nạp dữ liệu giả lần đầu.
   - Variable `API_URL` = `https://phusa-api-xxxx.onrender.com` để bật việc giữ API thức (không đặt thì việc này tự bỏ qua).

Sau đó mỗi lần đẩy code lên nhánh `main`, Render và Vercel tự build, triển khai lại. Lưu ý: GitHub tự tắt các việc chạy theo lịch nếu kho không có commit nào trong 60 ngày; khi đó vào tab *Actions* bật lại.

## Triển khai trên VPS (Docker Compose + Caddy)

Một máy chủ Linux có Docker là đủ, ví dụ máy miễn phí Oracle Cloud "Always Free" (ARM). Sơ đồ:

```
Internet ──443──▶ Caddy (HTTPS tự động) ──▶ web Next.js :5101 ──▶ API NestJS :5100 ──▶ PostgreSQL
                  chỉ Caddy mở cổng ra ngoài; web, API, CSDL nằm trong mạng nội bộ Docker
```

| File | Vai trò |
|---|---|
| [`docker-compose.prod.yml`](docker-compose.prod.yml) | 4 dịch vụ: `db`, `api`, `web`, `caddy`; chờ CSDL sẵn sàng, API khoẻ mới bật web |
| [`apps/api/Dockerfile`](apps/api/Dockerfile), [`apps/web/Dockerfile`](apps/web/Dockerfile) | Build từ thư mục gốc (npm workspaces). API tự chạy `prisma migrate deploy` khi khởi động |
| [`deploy/Caddyfile`](deploy/Caddyfile) | Tự xin, gia hạn chứng chỉ Let's Encrypt; thêm header bảo mật (HSTS, chống nhúng khung) |
| [`.env.production.example`](.env.production.example) | Tên miền, mật khẩu CSDL, `JWT_SECRET` (thiếu biến bắt buộc thì compose báo lỗi, không chạy) |
| [`deploy/reset-demo.sh`](deploy/reset-demo.sh) | Chạy lại seed: đưa dữ liệu demo về ban đầu (đặt lịch mỗi đêm, vì tài khoản demo công khai) |
| [`deploy/backup.sh`](deploy/backup.sh) | `pg_dump` ra `backups/`, giữ 14 bản gần nhất |

Các bước trên máy chủ:

1. Cài Docker, mở cổng 80 và 443 (trên Oracle Cloud phải mở cả trong Security List của mạng ảo lẫn tường lửa của máy).
2. Trỏ tên miền về IP máy chủ. Không có tên miền thì dùng `sslip.io`: IP `140.238.1.2` → `140-238-1-2.sslip.io` (tự trỏ, miễn phí).
3. Lấy mã nguồn về, tạo file biến môi trường:

   ```bash
   cp .env.production.example .env.production
   openssl rand -hex 24   # dán vào POSTGRES_PASSWORD
   openssl rand -hex 32   # dán vào JWT_SECRET
   ```

4. Bật và nạp dữ liệu giả lần đầu:

   ```bash
   docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
   ./deploy/reset-demo.sh
   ```

5. Đặt lịch `crontab -e`: `0 3 * * * /đường-dẫn/deploy/reset-demo.sh >> $HOME/phusa-reset.log 2>&1`.

Cập nhật phiên bản mới: lấy mã mới rồi chạy lại lệnh `up -d --build` (migration mới tự chạy khi API khởi động).

Chạy thử cả cụm trên máy mình (không HTTPS): tạo một file env với `SITE_ADDRESS=http://localhost`, `SITE_URL=http://localhost:8088`, `HTTP_PORT=8088`, `HTTPS_PORT=8443`, rồi chạy lệnh `up` ở trên với `-p phusa-thu --env-file <file đó>` để không đụng CSDL đang phát triển.

## Các lệnh hay dùng

| Lệnh | Việc |
|---|---|
| `npm run db:up` / `npm run db:down` | Bật / tắt PostgreSQL trong Docker |
| `npm run db:migrate` | Áp migration (và tạo migration mới khi sửa `schema.prisma`) |
| `npm run db:seed` | Xoá dữ liệu và sinh lại dữ liệu giả |
| `npm run db:reset` | Xoá sạch CSDL, chạy lại toàn bộ migration và seed |
| `npm run neon:seed` | Cập nhật cấu trúc và nạp lại dữ liệu demo lên **Neon** (dùng `DATABASE_URL_UNPOOLED`; xoá dữ liệu cũ trên Neon) |
| `npm run db:studio -w apps/api` | Mở Prisma Studio để xem dữ liệu |
| `npm test` | Kiểm thử đơn vị API (Jest, không cần CSDL) |
| `npm run test:int` | Kiểm thử tích hợp trên PostgreSQL thật (CSDL `nongsan_phusa_test`), gồm bài **20 yêu cầu tranh 5 tấn**, VAT, gạch nợ nhiều đơn và **hai phiếu thu cùng lúc**, API công khai, báo cáo, giới hạn số lần thử |

## Cấu trúc thư mục

```
.
├── apps/
│   ├── api/                 NestJS
│   │   ├── prisma/
│   │   │   ├── schema.prisma    mô hình dữ liệu
│   │   │   ├── migrations/      SQL migration (có ràng buộc CHECK viết tay)
│   │   │   └── seed.ts          sinh dữ liệu giả 6 tháng
│   │   └── src/
│   └── web/                 Next.js (app router)
│       ├── app/[lang]/          trang công khai /vi, /en (layout gốc riêng, html lang theo ngôn ngữ)
│       ├── app/(quan-ly)/       trang đăng nhập + quản trị (mỗi mục có actions.ts riêng)
│       ├── components/          form dùng chung, bảng dòng hàng, menu
│       └── lib/                 gọi API, định dạng tiền / ngày, phiên đăng nhập
├── docs/csdl.md             sơ đồ và giải thích CSDL
├── .github/workflows/       đưa dữ liệu demo về ban đầu mỗi đêm, giữ API thức (bản Render)
├── deploy/                  Caddyfile, script đưa dữ liệu demo về ban đầu, sao lưu (bản VPS)
├── docker-compose.yml       PostgreSQL 16 (cổng 5544) khi phát triển
├── docker-compose.prod.yml  bản chạy thật trên VPS: db + api + web + caddy
├── render.yaml              bản miễn phí: API trên Render (web trên Vercel: apps/web/vercel.json)
├── .env.example
└── .env.production.example
```

## Cổng

API 5100, web 5101, PostgreSQL 5544. Cổng API và PostgreSQL đổi trong `.env`; cổng web đổi ở script `dev`/`start` trong `apps/web/package.json`.
