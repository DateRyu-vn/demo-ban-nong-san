# Kịch bản demo 5 phút và hỏi đáp kỹ thuật

Tài liệu cho người trình bày: bấm gì, nói gì, mở file code nào, và câu trả lời ngắn cho các câu hỏi kỹ thuật hay gặp.
Công ty "Nông sản Phù Sa" và mọi số liệu đều là giả.

- Bản demo: https://demo-ban-nong-san.vercel.app · quản trị: `/dang-nhap`
- Tài khoản (mật khẩu chung `PhuSa@2026`): `chu@` (Chủ), `ketoan@` (Kế toán), `kinhdoanh@` (Kinh doanh), `kho@phusa.test` (Kho)

## 1. Chuẩn bị (10 phút trước)

1. **Đánh thức API:** mở https://demo-ban-nong-san.vercel.app/vi một lần. API chạy gói miễn phí, lần đầu sau lúc vắng có thể chờ 30–60 giây; mở trước để lúc demo không phải chờ.
2. **Dữ liệu sạch:** dữ liệu tự về ban đầu lúc 3 giờ sáng. Nếu hôm đó đã thử nhiều, vào GitHub → Actions → "Đưa dữ liệu demo về ban đầu" → *Run workflow* (khoảng 1 phút).
3. **Mở sẵn các tab:**
   - Tab 1: trang khách `/vi/quote`.
   - Tab 2: đăng nhập `chu@phusa.test`. Tài khoản Chủ làm được mọi bước, đỡ phải đăng xuất; khi nói thì vẫn nói rõ "bước này là việc của Kinh doanh / Kho / Kế toán".
   - Editor mở sẵn [stock-reservation.service.ts](../apps/api/src/sales/stock-reservation.service.ts).
   - Terminal ở `apps/api`, CSDL Docker đang chạy (`npm run db:up` ở thư mục gốc), gõ sẵn lệnh ở bước 6.
4. **Khách dùng khi demo:** *Đại lý cấp 1 Kim Ngân*, số điện thoại `0986848092` (nợ ít, còn nhiều hạn mức). Sản phẩm: *Cám lau*, 20 tấn (kho còn khoảng 88 tấn). Số liệu có thể lệch chút ít theo ngày vì seed tính từ hôm nay.

## 2. Kịch bản 5 phút

| Phút | Màn hình | Bấm | Nói (ý chính) |
|---|---|---|---|
| 0:00–0:30 | Trang chủ `/vi` | Lướt sản phẩm, đổi sang English | "Công ty bán sỉ cám, tấm, gạo. Khách xem sản phẩm và chỉ tiêu chất lượng (độ béo, tinh bột, độ ẩm), không thấy giá: giá báo riêng theo nhóm khách." |
| 0:30–1:00 | `/vi/quote` | Gửi yêu cầu: Cám lau, 20 tấn, SĐT `0986848092`, nơi giao Cần Thơ | "Khách gửi yêu cầu báo giá ngay trên web, thay cho gọi điện hay nhắn Zalo." |
| 1:00–2:00 | Quản trị → **Báo giá** | Yêu cầu mới → **Lập báo giá** (hệ thống tự chọn đúng khách nhờ trùng SĐT, giá tự lấy theo nhóm *Đại lý cấp 1*) → **Lưu báo giá (nháp)** → **Đánh dấu đã gửi khách** → **Khách đồng ý → tạo đơn** | "Giá và **thuế suất VAT** được **chép vào dòng báo giá, dòng đơn**: mai bảng giá hay thuế suất đổi thì đơn hôm nay vẫn giữ nguyên." |
| 2:00–2:40 | Đơn hàng vừa tạo | **Xác nhận, giữ hàng** → chỉ phần "lô đã giữ" | "Xác nhận đơn thì kiểm tra hạn mức công nợ và **giữ hàng theo lô, lô cũ trước (FIFO)**, tất cả trong một transaction. Thiếu hàng hay vượt hạn mức là huỷ hết, không giữ dở dang." |
| 2:40–3:30 | Cùng đơn → **Phiếu giao, cân xe** | Biển số `65C-123.45`, cân cả xe `35000`, xe rỗng `15020` (hàng 19.980 kg), ô Cám lau nhập `19980` → **Lưu phiếu giao** → **Hoàn tất đơn** | "Hàng rời bán theo cân. Thực giao 19,98 tấn nên **tiền hàng và VAT tính lại theo cân**, phần giữ dư trả về kho, đơn bắt đầu tính vào công nợ (gồm thuế) với hạn trả theo khách." |
| 3:30–4:00 | **Thu tiền** → **Lập phiếu thu** | Chọn *Đại lý Hưng Phát* (đang nợ 3 đơn), nhập `100000000` → **Xem đề xuất gạch nợ** → **Lưu phiếu thu** | "Đại lý chuyển một lần cho nhiều đơn. Hệ thống **gạch đơn có hạn trả sớm nhất trước**, đơn cuối gạch một phần; kế toán có thể tự chọn đơn. **Công nợ không lưu sẵn** mà luôn tính từ đơn và phần gạch nợ, nên không bao giờ lệch." |
| 4:00–4:40 | **Báo cáo** | Chọn *6 tháng gần đây* → xem bảng công nợ theo tuổi nợ, đơn cần đòi → **Xuất Excel**, mở file | "Doanh thu theo ngày giờ Việt Nam; công nợ chia nhóm quá hạn 1–30, 31–60, trên 60 ngày. Excel ghi **số thật**, dòng tổng là công thức `SUM`, kế toán lọc, cộng tiếp được." |
| 4:40–5:00 | Editor + terminal | Chạy lệnh dưới đây | "Bài kiểm thử khó nhất: 20 yêu cầu cùng lúc tranh 5 tấn, đúng 5 được nhận." |

Lệnh ở bước cuối (chạy trên CSDL kiểm thử riêng, khoảng 7 giây):

```bash
npm run test:int -- test/sales -t "tranh 5 tấn"
```

Kết quả mong đợi: `2 passed` (bài 20 × 1 tấn và bài 20 × 700 kg).

Khi kết quả hiện ra, chỉ vào [stock-reservation.service.ts:46–81](../apps/api/src/sales/stock-reservation.service.ts#L46) và giải thích 3 lớp chống xuất quá tồn ở câu hỏi 1 bên dưới.

### Nếu còn thời gian

- **Vượt hạn mức:** tạo đơn lớn cho khách còn ít hạn mức (vd *Đại lý cấp 1 Lộc Phát*, khoảng 20 tấn cám lau) → bấm xác nhận bị từ chối, hiện rõ vượt bao nhiêu → tick "Duyệt dù vượt hạn mức" (chỉ Chủ) → được xác nhận, có ghi nhật ký người duyệt.
- **Tra cứu đơn của khách:** `/en/track`, nhập mã đơn vừa tạo và số điện thoại → khách tự xem đã giao bao nhiêu, còn nợ bao nhiêu.
- **Kiểm kê:** Lô hàng → chọn lô → **Kiểm kê lô** → nhập số đếm thực tế → phiếu chờ Chủ duyệt mới đổi tồn (bật / tắt ở Cài đặt).
- **Phân quyền:** đăng nhập `kho@` → không thấy menu Báo cáo; gọi thẳng API báo cáo thì bị 403.

### Nếu có sự cố

- **Trang quay lâu ở lần đầu:** API đang khởi động lại (gói miễn phí). Nói ngắn gọn lý do, chờ 30–60 giây.
- **Bấm "Xác nhận" báo thiếu hàng hoặc vượt hạn mức:** đó chính là tính năng; giải thích luôn rồi đổi số lượng nhỏ hơn.
- **Mất mạng:** chạy bản local (`npm run dev`, xem README) với cùng dữ liệu seed.

## 3. Hỏi đáp kỹ thuật

### Tồn kho, đơn hàng

**1. Hai nhân viên cùng xác nhận đơn tranh lô hàng cuối, làm sao không xuất quá tồn?**
Ba lớp, đều trong một transaction ([stock-reservation.service.ts](../apps/api/src/sales/stock-reservation.service.ts)):
1. `SELECT … FOR UPDATE` khoá các lô của sản phẩm (dòng 46–52): đơn sau phải chờ đơn trước commit rồi mới đọc được số còn lại mới nhất.
2. `UPDATE lots SET reserved_kg = reserved_kg + x WHERE … AND on_hand_kg - reserved_kg >= x` (dòng 80–81): 0 dòng bị ảnh hưởng thì huỷ.
3. Ràng buộc trong CSDL `CHECK (reserved_kg <= on_hand_kg)` ([migration.sql:464](../apps/api/prisma/migrations/20261206054121_khoi_tao/migration.sql#L464)): code có sai thì CSDL vẫn chặn.
Có bài kiểm thử 20 yêu cầu song song ([sales.int-spec.ts:96](../apps/api/test/sales.int-spec.ts#L109)).

**2. Khoá nhiều lô một lúc, có bị deadlock không?**
Luôn khoá theo cùng một thứ tự (`ORDER BY id`), cả lúc giữ hàng lẫn lúc xuất kho, nên hai transaction không thể chờ nhau vòng tròn. Thứ tự lấy hàng FIFO thì sắp xếp trong bộ nhớ *sau khi* đã khoá.

**3. Sao không dùng mức cô lập SERIALIZABLE?**
Mặc định của PostgreSQL là READ COMMITTED. Khoá đúng dòng cần khoá (`FOR UPDATE`) là đủ và dễ đoán. SERIALIZABLE buộc phải viết vòng thử lại khi gặp lỗi xung đột; với lượng đơn của công ty bán sỉ thì không đáng.

**4. Vì sao "giữ hàng" (reserved) tách khỏi "đã xuất" (on_hand)?**
Xác nhận đơn chưa có xe tới lấy. Giữ hàng để đơn khác không bán mất, nhưng tồn thực tế chỉ giảm khi cân xuất. Huỷ đơn thì chỉ cần trả phần giữ. Mọi thay đổi đều ghi một dòng vào lịch sử kho (`stock_movements`), không sửa, không xoá.

**5. Cân thực tế lệch số đặt thì sao?**
Phiếu giao nhập cân cả xe và xe rỗng, net = hiệu hai số, CSDL có CHECK `net_kg = gross_kg - tare_kg`. Cho giao dư tối đa 5% ([fulfillment.service.ts:14](../apps/api/src/sales/fulfillment.service.ts#L14)). Khi hoàn tất, tiền hàng và thuế **tính lại theo số kg thực giao** và phần còn giữ được trả về kho ([fulfillment.service.ts:145](../apps/api/src/sales/fulfillment.service.ts#L145)).

**6. Giá đổi theo mùa vụ, đơn cũ có bị đổi giá không?**
Không. Bảng giá có ngày hiệu lực theo nhóm khách; khi lập báo giá hoặc đơn, giá được **chép vào dòng** (`price_per_ton` của dòng đơn, [line-pricing.service.ts:36](../apps/api/src/sales/line-pricing.service.ts#L36)). Báo cáo và công nợ đọc giá trên dòng, không đọc bảng giá.

**7. Sao khoá chính là số tự tăng mà không dùng UUID?**
Mọi bảng dùng `id` số nguyên tự tăng (`BigInt` cho hai bảng nhật ký ghi nhiều), mã cho người đọc là cột `code` riêng có `@unique` (`KH0001`, `DH-2611-0042`), sản phẩm có thêm `slug` cho URL ([schema.prisma](../apps/api/prisma/schema.prisma)). Lý do: một CSDL duy nhất, không có nhiều nơi tự sinh ID hay gộp dữ liệu; khoá 4–8 byte thay vì 16, chèn tuần tự nên index gọn, không phân mảnh như UUID v4.
Lộ ID có sao không? ID số chỉ có ở trang quản trị, mọi API ở đó cần đăng nhập và đúng vai trò. Phía công khai không dùng ID: tra cứu đơn cần cả mã đơn lẫn số điện thoại, có giới hạn số lần thử ([public.controller.ts:34](../apps/api/src/public/public.controller.ts#L34)). `randomUUID()` chỉ làm mã tạm khi tạo bản ghi: ghi `TMP-<uuid>`, lấy id do sequence cấp rồi đặt mã theo id trong cùng transaction, nên hai người tạo cùng lúc không trùng mã ([customers.service.ts:71](../apps/api/src/customers/customers.service.ts#L71)). Nếu sau này cần link công khai không đoán được: thêm cột `public_id` UUID v7 (sắp theo thời gian), khoá chính vẫn là số.

### Tiền, công nợ

**8. Vì sao không dùng số thực (float) cho tiền?**
`0.1 + 0.2 ≠ 0.3` với float. Tiền lưu `DECIMAL(15,0)` (đồng, không có số lẻ), tính bằng `Prisma.Decimal`, làm tròn nửa lên ở đúng một chỗ: [money.ts](../apps/api/src/common/money.ts). Khối lượng lưu số nguyên kg. API trả tiền dạng chuỗi để JavaScript không làm mất chính xác. Có kiểm thử đơn vị riêng cho cách tính tiền và thuế ([money.spec.ts](../apps/api/src/common/money.spec.ts)).

**9. Vì sao chép thuế suất VAT vào dòng đơn?**
Cùng lý do với giá: thuế suất có thể đổi (giảm 10% xuống 8% một thời gian, hoặc kế toán sửa lại mặt hàng). Nếu dòng đơn đọc thuế suất từ bảng sản phẩm thì đổi một con số là tiền thuế, tổng tiền, công nợ của **mọi đơn cũ đổi theo**, lệch với hoá đơn đã xuất. Nên lúc lập báo giá / đơn, thuế suất được chép vào `vat_rate` của dòng ([line-pricing.service.ts:60](../apps/api/src/sales/line-pricing.service.ts#L60)); khi hoàn tất, thuế tính lại theo số cân với thuế suất đã chép. Thuế tính từng dòng, làm tròn đến đồng; CHECK `total_amount = subtotal_amount + vat_amount + shipping_fee` ([migration.sql:29](../apps/api/prisma/migrations/20261207120000_vat_va_gach_no/migration.sql#L29)). Công nợ tính theo tổng sau thuế; báo cáo doanh thu tính **chưa thuế**, thuế tách cột (tiền thu hộ nhà nước). Có kiểm thử: đổi thuế suất sản phẩm sau khi tạo đơn, đơn vẫn giữ 5%.

**10. Công nợ lưu ở đâu?**
Không lưu sẵn. Công nợ = tổng `total_amount - paid_amount` của các đơn đã hoàn tất, tính bằng một câu SQL ([debt.service.ts:28](../apps/api/src/customers/debt.service.ts#L28)). Ưu: không bao giờ lệch giữa "số dư" và chứng từ. Nhược: tốn một câu truy vấn; khi dữ liệu rất lớn có thể thêm bảng tổng hợp cập nhật trong cùng transaction.

**11. Hai đơn của cùng một khách xác nhận cùng lúc, có lọt hạn mức không?**
Không. Trước khi tính công nợ, khoá dòng khách hàng bằng `FOR UPDATE` ([orders.service.ts:126](../apps/api/src/sales/orders.service.ts#L126)), nên hai đơn phải xếp hàng. Hạn mức tính cả đơn đã xác nhận nhưng chưa giao. Có bài kiểm thử: hai đơn mỗi đơn 60% hạn mức → chỉ một đơn được nhận ([sales.int-spec.ts:194](../apps/api/test/sales.int-spec.ts#L194)).

**12. Khách trả một lần cho nhiều đơn: gạch nợ thế nào, hai phiếu thu cùng lúc có gạch trùng không?**
Phiếu thu gắn với khách, bảng `payment_allocations` ghi trả cho đơn nào bao nhiêu. Mặc định gạch **đơn có hạn trả sớm nhất trước** (FIFO: giảm nợ quá hạn trước), kế toán chọn tay khi khách dặn. Chống gạch trùng, trong một transaction ([payments.service.ts:82](../apps/api/src/sales/payments.service.ts#L82)):
1. Khoá dòng khách `FOR UPDATE` (dòng 89): phiếu thu thứ hai của cùng khách phải chờ, rồi đọc số nợ mới nhất.
2. Khoá các đơn còn nợ theo thứ tự id, xếp FIFO trong bộ nhớ.
3. Cộng tiền từng đơn bằng `UPDATE … WHERE paid_amount + x <= total_amount` (dòng 98), thêm CHECK `paid_amount <= total_amount` trong CSDL.
Thu vượt tổng nợ thì từ chối, chưa ghi "tiền trả trước" (cần thêm số dư có của khách, để sau). Kiểm thử: hai phiếu 5 triệu cùng lúc cho khách nợ 7 triệu → một phiếu được ghi; 10 phiếu 700 nghìn tranh 2 triệu còn lại → đúng 2 phiếu ([sales.int-spec.ts:413](../apps/api/test/sales.int-spec.ts#L413)).

**13. Ai được vượt hạn mức, có lưu vết không?**
Chỉ Chủ, bằng cách tick xác nhận vượt. Đơn lưu người duyệt và thời điểm; bảng `audit_logs` ghi `CREDIT_OVERRIDE` kèm hạn mức và số nợ lúc đó. Các thao tác quan trọng khác (xác nhận, huỷ, hoàn tất, thu tiền, kiểm kê) cũng ghi nhật ký.

### Báo cáo

**14. Doanh thu tính theo ngày nào, múi giờ nào?**
Theo ngày **hoàn tất** đơn (lúc đó mới chốt cân và tiền), theo giờ Việt Nam: đơn xong lúc 00:30 ngày 1/12 thuộc tháng 12, có bài kiểm thử riêng. CSDL lưu UTC, chuyển múi giờ ngay trong SQL ([reports.service.ts:36](../apps/api/src/reports/reports.service.ts#L36)).

**15. SQL viết tay, có bị SQL injection không?**
Tham số đi qua `Prisma.sql` (có tham số hoá). Kiểu nhóm (ngày / tháng / khách / sản phẩm) là các đoạn SQL **cố định trong code**, người dùng chỉ chọn khoá; không ghép chuỗi người dùng gửi lên.

### Bảo mật

**16. Đăng nhập, lưu token thế nào?**
JWT nằm trong **cookie httpOnly** (JavaScript trên trình duyệt không đọc được), `sameSite=lax`, `secure` khi chạy thật. Trình duyệt chỉ nói chuyện với Next; Next gọi API từ phía server. Mỗi request, API đọc lại vai trò và trạng thái từ CSDL, nên khoá tài khoản có hiệu lực ngay.

**17. Phân quyền làm thế nào?**
Guard toàn cục: mặc định mọi API phải đăng nhập, route công khai phải ghi rõ `@Public()`. Vai trò khai bằng `@Roles(...)`, Chủ luôn được. Giao diện ẩn nút theo vai trò chỉ cho gọn; quyền thật luôn do API kiểm tra.

**18. Chống dò mật khẩu, spam form?**
Giới hạn theo IP: đăng nhập 5 lần/phút, yêu cầu báo giá 5 lần/10 phút, tra cứu đơn 10 lần/phút. Form công khai có ô bẫy bot. Tra cứu đơn cần cả mã đơn lẫn số điện thoại, sai gì cũng báo cùng một câu.
Chuyện đáng kể: trên Render, lúc đầu giới hạn chặn lung tung vì API lấy nhầm IP của proxy. Thêm `/api/health/ip` để xem chuỗi `X-Forwarded-For` thật (Cloudflare → máy cân bằng tải → API), từ đó đặt `TRUST_PROXY=3`, và kiểm tra IP giả gửi kèm bị bỏ qua ([client-ip-throttler.guard.ts](../apps/api/src/common/client-ip-throttler.guard.ts)).

### Kiểm thử, triển khai

**19. Sao kiểm thử trên PostgreSQL thật mà không mock?**
Những lỗi đáng sợ nhất (tranh hàng, khoá, CHECK, múi giờ) chỉ lộ ra trên CSDL thật. Kiểm thử tích hợp chạy trên CSDL riêng `nongsan_phusa_test`, xoá sạch trước mỗi file. Phần không cần CSDL (tính tiền và thuế, ngày giờ, phân quyền, đăng nhập, tra giá) có kiểm thử đơn vị riêng.

**20. Triển khai ra sao, tốn bao nhiêu?**
0 đồng: web Next.js trên Vercel, API NestJS trên Render (build từ Dockerfile), PostgreSQL trên Neon, cả ba ở Singapore. GitHub Actions đưa dữ liệu demo về ban đầu mỗi đêm và gọi API định kỳ cho khỏi ngủ. Có sẵn bản thứ hai cho VPS: Docker Compose + Caddy (HTTPS tự động), chỉ Caddy mở cổng ra ngoài.

**21. Hạn chế hiện tại (nói thẳng nếu bị hỏi)?**
- API gói miễn phí ngủ khi vắng, lần đầu chờ 30–60 giây.
- Giới hạn số lần thử lưu trong bộ nhớ: đúng khi chạy một máy; nhiều máy cần Redis.
- Chưa có CI chạy kiểm thử tự động mỗi lần đẩy code, chưa có kiểm thử giao diện (end-to-end).
- Một kho, chưa có hoá đơn điện tử, chưa nhận tiền trả trước (thu vượt nợ bị từ chối), phí vận chuyển chưa tính VAT.

**22. Nếu làm thật cho công ty, bước tiếp theo là gì?**
Hỏi nghiệp vụ trước khi viết thêm: thuế suất đúng của từng mặt hàng, hoá đơn điện tử, nhận trả trước / đặt cọc, nhiều kho, có chặn đơn khi khách đang nợ quá hạn không. Kỹ thuật: CI, sao lưu CSDL định kỳ, giám sát lỗi, thông báo Zalo khi có yêu cầu báo giá mới.
