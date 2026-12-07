import { Transform } from 'class-transformer';
import { IsEmail, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

// Bỏ khoảng trắng, dấu chấm, gạch trong số điện thoại: "0909.123 456" → "0909123456"
const normalizePhone = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/[\s.-]/g, '') : value;

const PHONE = /^0\d{9,10}$/;

/** POST /api/public/quote-requests: khách gửi yêu cầu báo giá từ trang web */
export class PublicQuoteRequestDto {
  @IsString()
  @MinLength(2, { message: 'Vui lòng nhập họ tên' })
  @MaxLength(100)
  contactName: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  companyName?: string;

  @Transform(normalizePhone)
  @Matches(PHONE, { message: 'Số điện thoại không hợp lệ' })
  phone: string;

  @IsOptional()
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email?: string;

  @IsOptional()
  @IsInt()
  productId?: number;

  // Khách nhập theo TẤN (vd 20 hoặc 2.5); lưu vào CSDL đổi ra kg số nguyên
  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Số lượng không hợp lệ' })
  @Min(0.05, { message: 'Số lượng tối thiểu 0,05 tấn (50 kg)' })
  @Max(10_000, { message: 'Số lượng tối đa 10.000 tấn' })
  quantityTons: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  message?: string;

  // Ô "bẫy" ẩn với người dùng. Người thật để trống; bot tự điền mọi ô sẽ điền vào đây.
  @IsOptional()
  @IsString()
  website?: string;
}

/** POST /api/public/orders/lookup: tra cứu đơn. Dùng POST để số điện thoại không nằm trên URL (log, lịch sử trình duyệt). */
export class OrderLookupDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^DH-\d{4}-\d{4,}$/, { message: 'Mã đơn có dạng DH-2612-0311' })
  code: string;

  @Transform(normalizePhone)
  @Matches(PHONE, { message: 'Số điện thoại không hợp lệ' })
  phone: string;
}
