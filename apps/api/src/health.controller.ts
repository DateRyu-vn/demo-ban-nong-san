import { Controller, Get, Req } from '@nestjs/common';
import { Public } from './auth/decorators';
import { PrismaService } from './prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  // GET /api/health: kiểm tra API sống và kết nối được CSDL
  @Public()
  @Get()
  async check() {
    let db: 'ok' | 'error' = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'error';
    }
    return { status: 'ok', db, time: new Date().toISOString() };
  }

  // GET /api/health/live: chỉ báo API đang chạy, KHÔNG chạm CSDL.
  // Dùng cho việc gọi định kỳ giữ API (Render) khỏi ngủ mà không đánh thức CSDL (Neon) theo.
  @Public()
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  // GET /api/health/ip: API đang nhìn thấy IP nào của người gọi, và chuỗi proxy đi qua.
  // Dùng để chọn đúng TRUST_PROXY khi chạy sau proxy (Render đi qua Cloudflare): req.ip phải là IP thật của bạn.
  // Chỉ trả về IP của chính người gọi và các proxy, không lộ gì của người khác.
  @Public()
  @Get('ip')
  ip(@Req() req: { ip?: string; headers: Record<string, string | string[] | undefined> }) {
    return {
      ip: req.ip,
      forwardedFor: req.headers['x-forwarded-for'] ?? null,
      cfConnectingIp: req.headers['cf-connecting-ip'] ?? null,
      trustProxy: process.env.TRUST_PROXY ?? null,
    };
  }
}
