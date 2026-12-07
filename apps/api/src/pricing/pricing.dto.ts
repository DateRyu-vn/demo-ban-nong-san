import { PriceGroup } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class PriceItemDto {
  @IsInt()
  productId: number;

  @IsEnum(PriceGroup)
  priceGroup: PriceGroup;

  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  pricePerTon: number; // VND / tấn
}

// POST /api/prices: một đợt đổi giá
export class CreatePriceChangeDto {
  @IsDateString({ strict: true }, { message: 'effectiveFrom phải có dạng YYYY-MM-DD' })
  effectiveFrom: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @ValidateNested({ each: true })
  @Type(() => PriceItemDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  items: PriceItemDto[];
}

// GET /api/prices/current?date=2026-12-10
export class CurrentPriceQuery {
  @IsOptional()
  @IsDateString({ strict: true })
  date?: string;
}
