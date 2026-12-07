# Thiết kế CSDL – Nông sản Phù Sa

> Công ty giả, dữ liệu giả. Schema thật nằm ở [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma), ràng buộc CHECK viết tay ở cuối [migration đầu tiên](../apps/api/prisma/migrations/).

## Quy ước chung

| Quy ước | Lý do |
|---|---|
| **Khối lượng lưu bằng kg, kiểu `Int`** | Số nguyên cộng trừ không bao giờ sai số. 20 tấn = `20000`. Bao 50 kg chỉ là cách hiển thị (`Product.kgPerUnit`). |
| **Tiền lưu `Decimal(15,0)`, đơn vị VND** | Không dùng `float` (0,1 + 0,2 ≠ 0,3). VND không có phần lẻ nên scale = 0. |
| **Giá tính theo tấn** | Nông sản sỉ báo giá theo tấn. Thành tiền = `kg × giá/tấn ÷ 1000`, làm tròn đến đồng. |
| **Bảng `snake_case`, model `PascalCase`** | Prisma dùng `@@map`/`@map`; SQL viết tay (báo cáo) dễ đọc. |
| **Bảng lịch sử chỉ thêm, không sửa/xoá** | `stock_movements`, `payments`, `audit_logs` là "sổ cái": muốn sửa thì ghi thêm dòng điều chỉnh. |

## Sơ đồ quan hệ

```mermaid
erDiagram
    users ||--o{ orders : "tạo"
    users ||--o{ audit_logs : "thực hiện"

    products ||--o{ price_list_items : "có giá theo nhóm + ngày"
    products ||--o{ lots : "nhập theo lô"

    customers ||--o{ quote_requests : "gửi (từ web)"
    customers ||--o{ quotes : "nhận"
    customers ||--o{ orders : "đặt"
    customers ||--o{ payments : "trả"

    quote_requests ||--o{ quotes : "được báo giá"
    quotes ||--|{ quote_items : "gồm"
    quotes |o--o| orders : "chuyển thành"

    orders ||--|{ order_items : "gồm"
    order_items ||--o{ order_allocations : "giữ hàng từ"
    lots ||--o{ order_allocations : "bị giữ bởi"

    orders ||--o{ deliveries : "giao bằng nhiều chuyến"
    deliveries ||--|{ delivery_lines : "gồm"
    order_items ||--o{ delivery_lines : "được giao"
    lots ||--o{ delivery_lines : "xuất từ"

    lots ||--o{ stock_movements : "lịch sử"
    lots ||--o{ stock_adjustments : "kiểm kê"
    orders ||--o{ payments : "được thanh toán"

    products {
        int id PK
        string code UK
        enum category "cám, cám viên, tấm, gạo, phụ phẩm"
        enum sale_unit "KG / TON / BAG_50KG"
        int kg_per_unit
        decimal fat_pct "chỉ tiêu cam kết"
        decimal starch_pct
        decimal moisture_pct
        decimal list_price_per_ton
        int min_stock_kg
    }
    price_list_items {
        int product_id FK
        enum price_group "DEALER_L1/L2, FACTORY, RETAIL"
        decimal price_per_ton
        date effective_from
    }
    customers {
        int id PK
        string code UK
        string phone
        enum price_group
        decimal credit_limit "hạn mức công nợ"
        int payment_term_days "số ngày được nợ"
    }
    lots {
        int id PK
        string code UK
        int product_id FK
        date production_date
        date expiry_date
        decimal fat_pct "chỉ tiêu thực tế"
        int received_kg
        int on_hand_kg "đang có"
        int reserved_kg "đã giữ cho đơn"
    }
    stock_movements {
        bigint id PK
        int lot_id FK
        enum type "RECEIPT/RESERVE/RELEASE/ISSUE/ADJUST"
        int qty_kg
        int order_id FK
        int delivery_id FK
    }
    quote_requests {
        int id PK
        string phone
        int product_id FK
        int quantity_kg
        enum status "NEW/QUOTED/REJECTED"
    }
    quotes {
        int id PK
        string code UK
        enum status "DRAFT/SENT/ACCEPTED/REJECTED/EXPIRED"
        date valid_until
    }
    orders {
        int id PK
        string code UK
        int customer_id FK
        int quote_id FK "UK"
        enum status "PENDING/CONFIRMED/DELIVERING/COMPLETED/CANCELLED"
        decimal total_amount
        decimal paid_amount
        date due_date "hạn trả"
        int credit_approved_by_id FK "Chủ duyệt vượt hạn mức"
    }
    order_items {
        int id PK
        int product_id FK
        int quantity_kg "đặt"
        int delivered_kg "cân thực tế"
        decimal price_per_ton "GIÁ CHỐT lúc bán"
        decimal line_amount
    }
    order_allocations {
        int order_item_id FK
        int lot_id FK
        int reserved_kg
    }
    deliveries {
        int id PK
        string code UK
        string vehicle_plate
        int gross_kg
        int tare_kg
        int net_kg
    }
    delivery_lines {
        int delivery_id FK
        int order_item_id FK
        int lot_id FK
        int qty_kg
    }
    stock_adjustments {
        int id PK
        int lot_id FK
        int system_kg
        int counted_kg
        int delta_kg
        enum status "PENDING/APPROVED/REJECTED"
    }
    app_settings {
        string key PK
        json value
    }
    payments {
        int id PK
        int order_id FK
        decimal amount
        enum method "CASH/BANK_TRANSFER"
        datetime paid_at
    }
```

*(Sơ đồ lược bớt các cột phụ và quan hệ `users` với từng bảng; xem đủ trong `schema.prisma`.)*

## Từng bảng, ngắn gọn

### Người dùng, nhật ký
- **`users`**: nhân viên đăng nhập, mỗi người một vai trò `OWNER` (Chủ), `ACCOUNTANT` (Kế toán), `SALES` (Kinh doanh), `WAREHOUSE` (Kho).
- **`audit_logs`**: ai làm gì, lúc nào, trên chứng từ nào (`ORDER_CONFIRM`, `ORDER_CANCEL`, `PAYMENT_CREATE`, `CREDIT_OVERRIDE`…). Cột `detail` kiểu JSON để ghi thêm số tiền, lý do.

### Sản phẩm, bảng giá
- **`products`**: cám lau, cám xay, cám trích ly, cám viên, tấm, gạo, trấu viên. Có **chỉ tiêu cam kết** (độ béo, tinh bột, độ ẩm) và giá niêm yết/tấn, mức tồn tối thiểu để cảnh báo.
- **`price_list_items`**: giá theo **nhóm khách** (đại lý cấp 1, cấp 2, nhà máy, khách lẻ) và **ngày hiệu lực**. Đổi giá theo vụ thì *thêm dòng mới*, không sửa dòng cũ. Giá đang áp dụng = dòng có `effective_from` lớn nhất mà ≤ hôm nay. Nhờ vậy xem lại được "tháng 8 bán cho đại lý cấp 1 giá bao nhiêu".

### Khách hàng
- **`customers`**: đại lý, nhà máy, trang trại. Mỗi khách thuộc một nhóm giá, có **hạn mức công nợ** (`credit_limit`) và **số ngày được nợ** (`payment_term_days`, vd 30 ngày; khách lẻ = 0 là trả ngay). Số điện thoại dùng cùng mã đơn để khách tự tra cứu đơn.

### Kho theo lô
- **`lots`**: mỗi lô là một mẻ sản xuất của một sản phẩm, có ngày sản xuất, hạn dùng và **chỉ tiêu thực tế** của lô. Ba con số: `received_kg` (nhập ban đầu), `on_hand_kg` (đang có trong kho), `reserved_kg` (đã giữ cho đơn đã xác nhận mà chưa giao). **Có thể bán = on_hand − reserved.**
- **`stock_movements`**: lịch sử kho. Mọi thay đổi số lượng lô đều ghi một dòng:

  | Loại | Khi nào | on_hand | reserved |
  |---|---|---|---|
  | `RECEIPT` | nhập lô | + | |
  | `RESERVE` | xác nhận đơn, giữ hàng | | + |
  | `RELEASE` | huỷ đơn / bỏ phần chênh sau khi cân | | − |
  | `ISSUE` | xuất giao theo số cân | − | − |
  | `ADJUST` | kiểm kê điều chỉnh | ± | |

  Cộng dồn lịch sử luôn phải ra đúng số đang lưu trong `lots` (seed đã kiểm tra điều này).

  **Có thể bán** của một sản phẩm = tổng `on_hand − reserved` của các lô **còn hạn**; lô quá hạn vẫn tính vào "đang có" nhưng không được bán, chờ kiểm kê huỷ.

  **Kiểm kê** (`ADJUST`): thủ kho nhập số kg đếm được, hệ thống tự tính chênh lệch. Dòng lô bị khoá bằng `SELECT … FOR UPDATE` trong lúc tính, nên hai thao tác cùng lúc trên một lô phải xếp hàng, không ghi đè nhau. Không cho điều chỉnh xuống dưới phần đang giữ cho đơn.

### Quy trình bán
- **`quote_requests`**: khách gửi từ form trên web (tên, SĐT, sản phẩm, số tấn, nơi giao). Chưa chắc đã là khách trong hệ thống; nhân viên xử lý thì gắn `customer_id`.
- **`quotes`** + **`quote_items`**: báo giá gửi khách, có hạn hiệu lực. Giá chào có thể khác bảng giá (thương lượng).
- **`orders`**: đơn hàng. `quote_id` là UNIQUE: một báo giá sinh tối đa một đơn. Có `due_date` (hạn trả) và người duyệt vượt hạn mức.
- **`order_items`**: dòng đơn, **lưu giá chốt** (`price_per_ton`) và khối lượng đặt / đã giao.
- **`order_allocations`**: dòng đơn được giữ từ lô nào, bao nhiêu kg. Giữ theo FIFO (lô sản xuất sớm, còn hạn trước).
- **`deliveries`**: phiếu giao kiêm **phiếu cân**: biển số xe, cân cả xe (`gross`), cân xe rỗng (`tare`), khối lượng hàng `net = gross − tare` (CSDL kiểm tra bằng CHECK). Đơn 40 tấn đi 2 chuyến = 2 phiếu.
- **`delivery_lines`**: chuyến xe đó chở bao nhiêu kg của dòng đơn nào, lấy từ lô nào (truy xuất được lô nào đã giao cho khách nào).

### Thanh toán, công nợ
- **`payments`**: mỗi lần thu tiền (một phần hoặc đủ) của một đơn, tiền mặt hoặc chuyển khoản.

## Ba câu hỏi thiết kế hay bị hỏi

### 1. Vì sao tách tồn kho theo lô?
- **Chất lượng khác nhau giữa các mẻ.** Cám gạo mẻ này độ béo 15,8 %, mẻ sau 13,9 %; nhà máy thức ăn chăn nuôi mua theo chỉ tiêu nên phải biết giao lô nào.
- **Hạn dùng.** Cám gạo nhanh ôi dầu (lô có `expiry_date`), phải xuất lô cũ trước (FIFO) và cảnh báo lô sắp hết hạn.
- **Truy xuất.** Khách phản ánh hàng ẩm → tra `delivery_lines` ra lô → biết lô đó còn giao cho những ai.
- Nếu chỉ có một con số "tồn của sản phẩm" thì không làm được ba việc trên.

### 2. Vì sao lưu giá trong dòng đơn mà không tham chiếu bảng giá?
Bảng giá thay đổi theo vụ. Nếu dòng đơn chỉ trỏ tới bảng giá, khi tháng sau tăng giá thì **doanh thu và công nợ của đơn cũ cũng "tự đổi"**, sai sổ sách. Vì vậy lúc tạo đơn, giá được **sao chép** vào `order_items.price_per_ton` và giữ nguyên mãi. Bảng giá chỉ dùng để *gợi ý* giá khi lập báo giá / đơn mới. Ngoài ra giá chốt có thể khác bảng giá do thương lượng.

Tiền của đơn: trước khi hoàn tất, `line_amount` tính theo khối lượng **đặt**; khi hoàn tất, tính lại theo khối lượng **cân thực tế** (`delivered_kg`), vì khách trả tiền theo cân.

### 3. Công nợ tính thế nào?
- Đơn **chỉ phát sinh công nợ khi `COMPLETED`** (đã giao, đã cân, đã chốt tiền). Khi đó `due_date = ngày hoàn tất + payment_term_days`.
- **Còn nợ của một đơn** = `total_amount − paid_amount`.
- **Công nợ của khách** = tổng còn nợ các đơn `COMPLETED`.
- **Quá hạn** = đơn còn nợ và `due_date < hôm nay`; **sắp đến hạn** = `due_date` trong vài ngày tới.
- Ghi thanh toán: thêm dòng `payments` **và** cộng `orders.paid_amount` trong **cùng một transaction**, nên hai con số không bao giờ lệch. CHECK đảm bảo `amount > 0`; câu UPDATE có điều kiện chặn trả vượt số còn nợ (xem mục thu tiền).
- **Chặn vượt hạn mức** khi xác nhận đơn: `công nợ hiện tại + giá trị các đơn đã xác nhận chưa hoàn tất + đơn mới > credit_limit` → từ chối, trừ khi Chủ duyệt (`credit_approved_by_id`). Khoá dòng khách khi kiểm tra để hai đơn cùng lúc không cùng lọt.

## Quy trình bán và xử lý đồng thời (bước 6)

```mermaid
stateDiagram-v2
    [*] --> PENDING: tạo đơn (trực tiếp hoặc từ báo giá)
    PENDING --> CONFIRMED: xác nhận = kiểm hạn mức + giữ hàng
    PENDING --> CANCELLED: huỷ
    CONFIRMED --> CANCELLED: huỷ (trả lại hàng đã giữ)
    CONFIRMED --> DELIVERING: phiếu giao, cân chuyến đầu
    DELIVERING --> DELIVERING: thêm chuyến
    DELIVERING --> COMPLETED: hoàn tất = chốt tiền theo cân, đặt hạn trả
    COMPLETED --> COMPLETED: thu tiền (một phần / đủ)
```

Mã nguồn: [`apps/api/src/sales`](../apps/api/src/sales). Kiểm thử trên PostgreSQL thật: [`apps/api/test/sales.int-spec.ts`](../apps/api/test/sales.int-spec.ts) (`npm run test:int`).

### Chống xuất quá tồn: xác nhận đơn

Mọi bước trong **một transaction** (`OrdersService.confirm`, `StockReservationService.reserveForOrder`):

1. **Khoá đơn** `SELECT … FROM orders WHERE id = ? FOR UPDATE`, chỉ đơn `PENDING` mới đi tiếp, nên bấm xác nhận 5 lần cùng lúc thì chỉ giữ hàng một lần.
2. **Khoá khách** rồi tính công nợ (xem mục công nợ).
3. **Khoá các lô** còn hàng của sản phẩm trong đơn:

   ```sql
   SELECT id, on_hand_kg, reserved_kg, production_date FROM lots
   WHERE product_id IN (...) AND on_hand_kg > reserved_kg
   ORDER BY id
   FOR UPDATE;
   ```

   Đơn thứ hai muốn đụng cùng lô phải **chờ** đơn thứ nhất commit, rồi mới đọc được số còn lại mới nhất. Khoá luôn theo thứ tự `id` để hai đơn không chờ nhau vòng tròn (deadlock).
4. Chia hàng **FIFO** (lô sản xuất sớm trước) trong bộ nhớ; thiếu bất kỳ dòng nào → huỷ cả transaction, đơn vẫn `PENDING`.
5. Cộng phần giữ bằng câu lệnh **có điều kiện**, lớp bảo vệ thứ hai:

   ```sql
   UPDATE lots SET reserved_kg = reserved_kg + :kg
   WHERE id = :lot_id AND on_hand_kg - reserved_kg >= :kg;   -- 0 dòng → huỷ
   ```

6. Lớp cuối cùng: CHECK `reserved_kg <= on_hand_kg` trong CSDL.

**Kết quả kiểm thử:** 20 yêu cầu × 1 tấn bắn cùng lúc vào lô 5 tấn → đúng 5 được chấp nhận, lô giữ đúng 5.000 kg. Với 700 kg/yêu cầu → 7 được chấp nhận, còn 100 kg. *Thí nghiệm:* tạm bỏ `FOR UPDATE` và điều kiện trong `UPDATE` thì có request đọc số cũ và cố giữ quá tồn; chỉ còn CHECK của CSDL chặn lại (báo lỗi thô), bài kiểm thử chuyển sang đỏ.

### Hạn mức công nợ

Khi xác nhận: khoá dòng khách (`SELECT … FROM customers WHERE id = ? FOR UPDATE`), rồi tính
`công nợ hiện tại + đơn đã xác nhận chưa hoàn tất + đơn này`. Vượt `credit_limit` → 409, trừ khi **Chủ** gửi `overrideCredit: true` (ghi `credit_approved_by_id` và nhật ký `CREDIT_OVERRIDE`). Vì khách bị khoá, hai đơn của cùng khách xác nhận cùng lúc phải xếp hàng: kiểm thử 2 đơn × 60 % hạn mức → chỉ một đơn lọt.

### Giao hàng theo cân

Một phiếu = một chuyến xe: `net = gross − tare`, tổng các dòng phải bằng `net`. Hệ thống xuất từ **chính các lô đã giữ** cho dòng đó (lô cũ trước): giảm `on_hand` theo số cân, giảm `reserved` tương ứng. Cân dư (tối đa +5 % so với đặt) lấy thêm phần còn trống của cùng các lô. **Hoàn tất**: bỏ giữ phần chênh còn lại, tính lại tiền theo `delivered_kg` (khách trả theo cân), `due_date = hôm nay + payment_term_days`.

### Thu tiền

```sql
UPDATE orders SET paid_amount = paid_amount + :amount
WHERE id = :id AND status = 'COMPLETED' AND paid_amount + :amount <= total_amount;
-- 0 dòng → đơn chưa hoàn tất hoặc trả vượt số còn nợ
```

Rồi thêm dòng `payments` trong cùng transaction. Hai kế toán cùng nhập khoản bằng số còn nợ → chỉ một khoản được ghi, tổng phiếu thu luôn bằng `paid_amount`.

### Thứ tự khoá (tránh deadlock)

Mọi thao tác khoá theo cùng một chiều: **đơn → khách → lô (theo id)**. Kiểm kê chỉ khoá lô. Không có hai thao tác nào khoá theo chiều ngược nhau.

## Cài đặt và kiểm kê

- **`app_settings`**: khoá–giá trị, chỉ Chủ đổi (`PATCH /api/settings`), có nhật ký. Danh sách khoá và mặc định nằm trong code; CSDL chỉ lưu cái đã đổi.
  - `adjustmentRequiresApproval` (mặc định bật): kiểm kê cần Chủ duyệt.
  - `blockExpiredLots` (mặc định bật): lô quá hạn không được giữ hàng, không tính vào "có thể bán". Tắt để bán thanh lý.
- **`stock_adjustments`**: phiếu kiểm kê `PENDING → APPROVED / REJECTED`. Phiếu lưu `system_kg`, `counted_kg`, `delta_kg`; khi duyệt, **áp chênh lệch** vào tồn hiện tại (từ lúc đếm đến lúc duyệt lô có thể đã xuất giao). Tắt duyệt, hoặc người lập là Chủ → tự duyệt ngay. Unique index có điều kiện `(lot_id) WHERE status = 'PENDING'`: mỗi lô chỉ một phiếu chờ. Duyệt bằng `UPDATE … WHERE status = 'PENDING'` nên bấm duyệt hai lần chỉ áp dụng một lần.

## Ràng buộc CHECK đã có

| Bảng | Ràng buộc |
|---|---|
| `lots` | `received_kg > 0`; `0 ≤ reserved_kg ≤ on_hand_kg` |
| `order_items` | `quantity_kg > 0`, `delivered_kg ≥ 0`, `price_per_ton ≥ 0` |
| `order_allocations` | `reserved_kg ≥ 0` |
| `orders` | tiền không âm |
| `payments` | `amount > 0` |
| `deliveries` | `tare > 0`, `gross > tare`, `net = gross − tare` |
| `delivery_lines` | `qty_kg > 0` |
| `customers` | hạn mức, số ngày nợ không âm |
| `stock_adjustments` | `counted_kg ≥ 0`, `delta_kg ≠ 0`; unique `(lot_id)` khi `PENDING` |

## Dữ liệu seed

`npm run db:seed` mô phỏng 6 tháng hoạt động theo từng ngày (cố định hạt giống ngẫu nhiên nên lần nào cũng ra cùng dữ liệu):

- 4 tài khoản (mỗi vai trò một), 10 sản phẩm, 2 đợt bảng giá × 4 nhóm khách.
- 30 khách: 5 nhà máy, 8 đại lý cấp 1, 10 đại lý cấp 2, 7 trại chăn nuôi.
- ~380 lô nhập, ~300 đơn (đủ các trạng thái), ~340 chuyến giao có cân, ~340 phiếu thu.
- Có công nợ quá hạn, có sản phẩm dưới mức tồn tối thiểu, một lô sắp hết hạn và một lô đã quá hạn, có yêu cầu báo giá mới chưa xử lý, một đơn được Chủ duyệt vượt hạn mức để demo.
