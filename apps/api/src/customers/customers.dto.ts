import { PartialType } from '@nestjs/mapped-types';
import { PriceGroup } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { PageQuery } from '../common/pagination';

// Bỏ khoảng trắng, dấu chấm, gạch trong số điện thoại: "0909.123 456" → "0909123456"
const normalizePhone = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/[\s.-]/g, '') : value;

export class CreateCustomerDto {
  @IsString()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactName?: string;

  @Transform(normalizePhone)
  @Matches(/^0\d{9,10}$/, { message: 'Số điện thoại không hợp lệ' })
  phone: string;

  @IsOptional()
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email?: string;

  @IsOptional()
  @Matches(/^\d{10}(-\d{3})?$/, { message: 'Mã số thuế gồm 10 số (hoặc 10 số-3 số)' })
  taxCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  province?: string;

  @IsOptional()
  @IsEnum(PriceGroup)
  priceGroup?: PriceGroup;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

// Kinh doanh sửa thông tin chung. Hạn mức công nợ KHÔNG nằm ở đây (xem UpdateCreditDto).
export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// Chỉ Chủ: đổi hạn mức công nợ và số ngày được nợ
export class UpdateCreditDto {
  @IsInt()
  @Min(0)
  @Max(100_000_000_000)
  creditLimit: number;

  @IsInt()
  @Min(0)
  @Max(365)
  paymentTermDays: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class CustomerQuery extends PageQuery {
  @IsOptional()
  @IsString()
  search?: string; // tìm theo tên, mã, số điện thoại

  @IsOptional()
  @IsEnum(PriceGroup)
  priceGroup?: PriceGroup;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  active?: boolean;
}
