/**
 * KIỂM THỬ giới hạn số lần thử theo IP, gọi HTTP thật (supertest) vào các module đăng nhập và công khai,
 * dùng đúng cấu hình giới hạn và guard toàn cục như ứng dụng thật.
 */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../src/auth/auth.module';
import { THROTTLER_OPTIONS } from '../src/common/throttler.config';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PublicModule } from '../src/public/public.module';

let app: INestApplication;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(THROTTLER_OPTIONS), PrismaModule, AuthModule, PublicModule],
  }).compile();
  app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
});
afterAll(() => app.close());

const login = (ip: string) =>
  request(app.getHttpServer())
    .post('/api/auth/login')
    .set('X-Client-IP', ip)
    .send({ email: 'khong-co@phusa.test', password: 'sai-mat-khau' });

describe('Giới hạn đăng nhập theo IP', () => {
  it('5 lần sai trong một phút vẫn trả 401; lần thứ 6 bị chặn 429 với thông báo tiếng Việt', async () => {
    for (let i = 0; i < 5; i++) expect((await login('203.0.113.7')).status).toBe(401);
    const blocked = await login('203.0.113.7');
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toContain('thử quá nhiều lần');
  });

  it('IP khác không bị ảnh hưởng', async () => {
    expect((await login('198.51.100.9')).status).toBe(401);
  });

  it('API không giới hạn chung mọi route (chỉ các route được chọn)', async () => {
    for (let i = 0; i < 15; i++) {
      expect((await request(app.getHttpServer()).get('/api/public/products').set('X-Client-IP', '203.0.113.7')).status).toBe(200);
    }
  });
});
