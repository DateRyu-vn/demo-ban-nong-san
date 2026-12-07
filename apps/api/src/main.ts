import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

// Một số cột id là BIGINT (stock_movements, audit_logs). JSON.stringify không hỗ trợ BigInt
// nên báo lỗi khi trả về; đổi sang chuỗi để không mất chính xác.
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function () {
  return this.toString();
};

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Chạy sau proxy của nhà cung cấp (vd Render): tin N tầng proxy để req.ip là IP thật của người gọi.
  // Để trống khi API chỉ nằm trong mạng nội bộ (Docker Compose) hoặc chạy trên máy.
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

  // Mọi đường dẫn API đều bắt đầu bằng /api (vd: /api/health)
  app.setGlobalPrefix('api');

  // Kiểm tra dữ liệu gửi lên theo DTO (class-validator):
  // whitelist bỏ field lạ, forbidNonWhitelisted báo lỗi nếu gửi field không khai báo
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  // Cho phép web (Next.js, cổng 5101) gọi API
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5101' });

  // Đóng kết nối Prisma gọn gàng khi tắt server
  app.enableShutdownHooks();

  // PORT: do nền tảng chạy (vd Render) cấp; API_PORT: khi chạy trên máy / Docker Compose
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 5100);
  await app.listen(port);
  console.log(`API Nông sản Phù Sa đang chạy: http://localhost:${port}/api`);
}

bootstrap();
