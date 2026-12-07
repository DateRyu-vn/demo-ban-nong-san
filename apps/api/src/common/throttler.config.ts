import type { ThrottlerModuleOptions } from '@nestjs/throttler';

// Cấu hình giới hạn số lần thử (đăng nhập, form công khai).
// Chỉ áp ở route có ClientIpThrottlerGuard (mỗi route tự đặt mức bằng @Throttle). Lưu trong bộ nhớ: một máy chủ là đủ.
export const THROTTLER_OPTIONS: ThrottlerModuleOptions = {
  throttlers: [{ name: 'default', ttl: 60_000, limit: 10 }],
  errorMessage: 'Bạn thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.',
};
