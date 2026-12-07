import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { timingSafeEqual } from 'node:crypto';

/**
 * Giới hạn số lần gọi theo IP THẬT của người dùng.
 *
 * Trình duyệt không gọi thẳng API: mọi yêu cầu đi qua server Next, nên IP mà API thấy là IP của Next.
 * Vì vậy Next gửi kèm IP người dùng trong header X-Client-IP. Chỉ tin header này khi:
 * - không đặt INTERNAL_API_KEY: API nằm trong mạng nội bộ Docker, người ngoài không gọi tới được; hoặc
 * - có đặt INTERNAL_API_KEY (API mở ra Internet, vd Render) và yêu cầu gửi đúng khoá trong X-Internal-Key,
 *   tức là đến từ server Next của mình. Người ngoài tự gửi X-Client-IP giả thì bị bỏ qua, tính theo IP thật của họ.
 */
@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const ip = req.headers?.['x-client-ip'];
    if (typeof ip === 'string' && ip && fromOurWebServer(req.headers?.['x-internal-key'])) return ip;
    return req.ip;
  }
}

function fromOurWebServer(sent: unknown): boolean {
  const key = process.env.INTERNAL_API_KEY;
  if (!key) return true; // chế độ mạng nội bộ
  if (typeof sent !== 'string') return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b); // so sánh không lộ thời gian
}
