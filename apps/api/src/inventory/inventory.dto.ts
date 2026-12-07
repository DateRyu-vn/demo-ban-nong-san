import { AdjustmentStatus, StockMovementType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PageQuery } from '../common/pagination';

// POST /api/lots: phiếu nhập lô
export class CreateLotDto {
  @IsInt()
  productId: number;

  @IsDateString({ strict: true }, { message: 'productionDate phải có dạng YYYY-MM-DD' })
  productionDate: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'expiryDate phải có dạng YYYY-MM-DD' })
  expiryDate?: string;

  // Chỉ tiêu THỰC TẾ đo được của lô (%)
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  fatPct?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  starchPct?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  moisturePct?: number;

  @IsInt()
  @Min(1)
  @Max(10_000_000) // 10.000 tấn
  receivedKg: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

// POST /api/lots/:id/adjust: kiểm kê, nhập số kg ĐẾM ĐƯỢC thực tế
export class AdjustLotDto {
  @IsInt()
  @Min(0)
  countedKg: number;

  @IsString()
  @MinLength(3, { message: 'Phải ghi lý do điều chỉnh' })
  @MaxLength(500)
  reason: string;
}

export const LOT_STATUSES = ['in_stock', 'expiring', 'expired', 'empty', 'all'] as const;
export type LotStatus = (typeof LOT_STATUSES)[number];

// GET /api/lots?productId=1&status=in_stock
export class LotQuery extends PageQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  productId?: number;

  // in_stock: còn hàng | expiring: còn hàng, hết hạn trong 14 ngày | expired: còn hàng nhưng quá hạn
  // empty: đã hết | all: tất cả
  @IsOptional()
  @IsIn(LOT_STATUSES)
  status: LotStatus = 'in_stock';
}

// GET /api/stock-movements?lotId=&productId=&type=&from=&to=
export class MovementQuery extends PageQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  lotId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  productId?: number;

  @IsOptional()
  @IsEnum(StockMovementType)
  type?: StockMovementType;

  @IsOptional()
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  to?: string;
}

// GET /api/stock-adjustments?status=PENDING&lotId=
export class AdjustmentQuery extends PageQuery {
  @IsOptional()
  @IsEnum(AdjustmentStatus)
  status?: AdjustmentStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  lotId?: number;
}

// Chủ duyệt / từ chối phiếu kiểm kê
export class ReviewAdjustmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class RejectAdjustmentDto {
  @IsString()
  @MinLength(3, { message: 'Phải ghi lý do từ chối' })
  @MaxLength(500)
  note: string;
}
