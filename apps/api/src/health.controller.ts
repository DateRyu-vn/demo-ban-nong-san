import { Controller, Get } from '@nestjs/common';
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
}
