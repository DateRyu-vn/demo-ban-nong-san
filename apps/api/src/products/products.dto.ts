import { PartialType } from '@nestjs/mapped-types';
import { ProductCategory, SaleUnit } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { VAT_RATES } from '../common/money';
import { PageQuery } from '../common/pagination';

export class CreateProductDto {
  @Matches(/^[A-Z0-9-]{2,30}$/, { message: 'Mã sản phẩm chỉ gồm chữ in hoa, số, dấu gạch ngang' })
  code: string;

  @IsString()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  nameEn?: string;

  @IsEnum(ProductCategory)
  category: ProductCategory;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsEnum(SaleUnit)
  saleUnit: SaleUnit;

  @IsInt()
  @Min(1)
  kgPerUnit: number;

  // phần trăm, tối đa 2 chữ số thập phân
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

  // Tiền VND là số nguyên
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  listPricePerTon: number;

  // Thuế suất GTGT mặc định (%). Báo giá / đơn tạo sau sẽ chép giá trị này vào từng dòng.
  @IsOptional()
  @IsIn(VAT_RATES)
  vatRate?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  minStockKg?: number;
}

// Sửa: mọi field đều tuỳ chọn; thêm cờ ngừng bán. Không cho sửa mã (code) vì là định danh nghiệp vụ.
export class UpdateProductDto extends PartialType(CreateProductDto) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ProductQuery extends PageQuery {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(ProductCategory)
  category?: ProductCategory;

  // ?active=true | false; bỏ trống = tất cả
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  active?: boolean;
}
