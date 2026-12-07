import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export const GROUP_BY = ['day', 'month', 'customer', 'product'] as const;
export type GroupBy = (typeof GROUP_BY)[number];

// ?from=2026-07-01&to=2026-12-07 (ngày theo giờ Việt Nam, tính cả hai đầu). Bỏ trống = từ đầu tháng đến hôm nay.
export class PeriodQuery {
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'from phải có dạng YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'to phải có dạng YYYY-MM-DD' })
  to?: string;
}

export class SalesQuery extends PeriodQuery {
  @IsOptional()
  @IsIn(GROUP_BY)
  groupBy: GroupBy = 'month';
}

export class DebtQuery {
  // "Sắp đến hạn" = hạn trả trong N ngày tới
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  dueSoonDays: number = 7;
}
