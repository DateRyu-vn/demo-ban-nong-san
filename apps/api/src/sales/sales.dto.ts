import { OrderStatus, PaymentMethod, QuoteRequestStatus, QuoteStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PageQuery } from '../common/pagination';

// ─────────── Dòng hàng (dùng chung cho báo giá và đơn hàng) ───────────

export class LineInputDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1)
  @Max(10_000_000)
  quantityKg: number;

  // Bỏ trống = lấy giá theo bảng giá của nhóm khách tại hôm nay
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  pricePerTon?: number;
}

class SalesDocBase {
  @IsInt()
  customerId: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  deliveryAddress?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  shippingFee?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;

  @ValidateNested({ each: true })
  @Type(() => LineInputDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  items: LineInputDto[];
}

// ─────────── Yêu cầu báo giá, báo giá ───────────

export class QuoteRequestQuery extends PageQuery {
  @IsOptional()
  @IsEnum(QuoteRequestStatus)
  status?: QuoteRequestStatus;
}

export class UpdateQuoteRequestDto {
  @IsOptional()
  @IsIn(['NEW', 'REJECTED'])
  status?: 'NEW' | 'REJECTED'; // QUOTED được đặt tự động khi lập báo giá

  @IsOptional()
  @IsInt()
  customerId?: number;
}

export class CreateQuoteDto extends SalesDocBase {
  @IsOptional()
  @IsInt()
  quoteRequestId?: number;

  @IsDateString({ strict: true }, { message: 'validUntil phải có dạng YYYY-MM-DD' })
  validUntil: string;
}

export class QuoteQuery extends PageQuery {
  @IsOptional()
  @IsEnum(QuoteStatus)
  status?: QuoteStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  customerId?: number;
}

// ─────────── Đơn hàng ───────────

export class CreateOrderDto extends SalesDocBase {}

export class ConfirmOrderDto {
  // Chủ xác nhận đơn dù vượt hạn mức công nợ
  @IsOptional()
  @IsBoolean()
  overrideCredit?: boolean;
}

export class CancelOrderDto {
  @IsString()
  @MinLength(3, { message: 'Phải ghi lý do huỷ' })
  @MaxLength(500)
  reason: string;
}

export class OrderQuery extends PageQuery {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  customerId?: number;

  @IsOptional()
  @IsString()
  search?: string; // mã đơn

  @IsOptional()
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  to?: string;
}

// ─────────── Giao hàng, cân ───────────

export class DeliveryLineDto {
  @IsInt()
  orderItemId: number;

  @IsInt()
  @Min(1)
  qtyKg: number;
}

export class CreateDeliveryDto {
  @IsString()
  @MinLength(4)
  @MaxLength(20)
  vehiclePlate: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  driverName?: string;

  @IsInt()
  @Min(1)
  grossKg: number; // cân cả xe và hàng

  @IsInt()
  @Min(1)
  tareKg: number; // cân xe rỗng

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  // Hàng trên xe chia theo dòng đơn; tổng phải bằng gross - tare
  @ValidateNested({ each: true })
  @Type(() => DeliveryLineDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  lines: DeliveryLineDto[];
}

// ─────────── Thanh toán ───────────

/** Thu tiền cho MỘT đơn (lối tắt ở trang đơn hàng): tạo phiếu thu có một dòng phân bổ */
export class CreatePaymentDto {
  @IsInt()
  @Min(1)
  @Max(100_000_000_000)
  amount: number;

  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string; // số giao dịch ngân hàng

  // Bỏ trống = bây giờ
  @IsOptional()
  @IsISO8601()
  paidAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class AllocationInputDto {
  @IsInt()
  orderId: number;

  @IsInt()
  @Min(1)
  @Max(100_000_000_000)
  amount: number;
}

/**
 * Phiếu thu theo khách. Không gửi allocations → tự gạch nợ đơn có hạn trả sớm nhất trước (FIFO).
 * Có allocations (kế toán chọn tay) → tổng phân bổ phải bằng đúng số tiền thu.
 */
export class CreateCustomerPaymentDto extends CreatePaymentDto {
  @IsInt()
  customerId: number;

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => AllocationInputDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  allocations?: AllocationInputDto[];
}

export class PaymentQuery extends PageQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  customerId?: number;
}

export class SuggestAllocationQuery {
  @Type(() => Number)
  @IsInt()
  customerId: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000_000)
  amount?: number;
}
