-- Bước: thêm VAT và phiếu thu gạch nợ nhiều đơn. Viết tay để GIỮ dữ liệu đang có.

-- ─────────── 1) VAT ───────────

-- Thuế suất mặc định của sản phẩm (áp dụng cho báo giá / đơn tạo SAU này)
ALTER TABLE "products" ADD COLUMN "vat_rate" SMALLINT NOT NULL DEFAULT 0;

-- Dòng báo giá / dòng đơn SAO CHÉP thuế suất lúc tạo. Dữ liệu cũ lập khi chưa tính thuế → 0%,
-- nên tổng tiền các đơn cũ giữ nguyên (không tự nhiên phát sinh thêm nợ).
ALTER TABLE "quote_items" ADD COLUMN "vat_rate" SMALLINT NOT NULL DEFAULT 0,
                          ADD COLUMN "vat_amount" DECIMAL(15,0) NOT NULL DEFAULT 0;
ALTER TABLE "quote_items" ALTER COLUMN "vat_rate" DROP DEFAULT;
ALTER TABLE "order_items" ADD COLUMN "vat_rate" SMALLINT NOT NULL DEFAULT 0,
                          ADD COLUMN "vat_amount" DECIMAL(15,0) NOT NULL DEFAULT 0;
ALTER TABLE "order_items" ALTER COLUMN "vat_rate" DROP DEFAULT;

ALTER TABLE "quotes" ADD COLUMN "subtotal_amount" DECIMAL(15,0) NOT NULL DEFAULT 0,
                     ADD COLUMN "vat_amount" DECIMAL(15,0) NOT NULL DEFAULT 0;
ALTER TABLE "orders" ADD COLUMN "subtotal_amount" DECIMAL(15,0) NOT NULL DEFAULT 0,
                     ADD COLUMN "vat_amount" DECIMAL(15,0) NOT NULL DEFAULT 0;
UPDATE "quotes" SET "subtotal_amount" = "total_amount" - "shipping_fee";
UPDATE "orders" SET "subtotal_amount" = "total_amount" - "shipping_fee";

-- CHECK: thuế suất hợp lệ ở Việt Nam; tổng tiền luôn = tiền hàng + thuế + phí vận chuyển; không trả quá tổng
ALTER TABLE "products"    ADD CONSTRAINT "products_vat_rate_valid"    CHECK ("vat_rate" IN (0, 5, 8, 10));
ALTER TABLE "quote_items" ADD CONSTRAINT "quote_items_vat_valid"      CHECK ("vat_rate" IN (0, 5, 8, 10) AND "vat_amount" >= 0);
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_vat_valid"      CHECK ("vat_rate" IN (0, 5, 8, 10) AND "vat_amount" >= 0);
ALTER TABLE "quotes"      ADD CONSTRAINT "quotes_total_consistent"    CHECK ("total_amount" = "subtotal_amount" + "vat_amount" + "shipping_fee");
ALTER TABLE "orders"      ADD CONSTRAINT "orders_total_consistent"    CHECK ("total_amount" = "subtotal_amount" + "vat_amount" + "shipping_fee");
ALTER TABLE "orders"      ADD CONSTRAINT "orders_paid_not_over_total" CHECK ("paid_amount" <= "total_amount");

-- ─────────── 2) Phiếu thu theo khách + bảng phân bổ (gạch nợ) ───────────

CREATE TABLE "payment_allocations" (
    "id" SERIAL NOT NULL,
    "payment_id" INTEGER NOT NULL,
    "order_id" INTEGER NOT NULL,
    "amount" DECIMAL(15,0) NOT NULL,
    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payment_allocations_amount_positive" CHECK ("amount" > 0)
);
CREATE INDEX "payment_allocations_order_id_idx" ON "payment_allocations"("order_id");
CREATE UNIQUE INDEX "payment_allocations_payment_id_order_id_key" ON "payment_allocations"("payment_id", "order_id");
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Mỗi phiếu thu cũ trả cho đúng một đơn → chuyển thành một dòng phân bổ, rồi bỏ cột order_id
INSERT INTO "payment_allocations" ("payment_id", "order_id", "amount")
SELECT "id", "order_id", "amount" FROM "payments";

ALTER TABLE "payments" DROP CONSTRAINT "payments_order_id_fkey";
DROP INDEX "payments_order_id_idx";
ALTER TABLE "payments" DROP COLUMN "order_id";
