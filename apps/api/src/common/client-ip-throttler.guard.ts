import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Giới hạn số lần gọi theo IP THẬT của người dùng.
 *
 * Trình duyệt không gọi thẳng API: mọi yêu cầu đi qua server Next, nên IP mà API thấy luôn là IP của Next.
 * Vì vậy Next gửi kèm IP người dùng (lấy từ X-Forwarded-For do Caddy đặt) trong header X-Client-IP.
 * Tin header này được vì khi triển khai, API chỉ nằm trong mạng nội bộ Docker, người ngoài không gọi tới được.
 */
@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const ip = req.headers?.['x-client-ip'];
    return typeof ip === 'string' && ip ? ip : req.ip;
  }
}
