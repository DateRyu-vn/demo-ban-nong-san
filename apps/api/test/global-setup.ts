import { execSync } from 'node:child_process';

// Chạy MỘT lần trước toàn bộ kiểm thử tích hợp: áp các migration còn thiếu vào CSDL kiểm thử
// (kể cả ràng buộc CHECK viết tay), để kiểm thử chạy trên đúng cấu trúc như bản thật.
// "migrate deploy" không xoá dữ liệu; mỗi bài kiểm thử tự TRUNCATE dữ liệu của nó (xem resetDb).
export default function globalSetup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Thiếu TEST_DATABASE_URL trong .env');
  if (url === process.env.DATABASE_URL) throw new Error('TEST_DATABASE_URL phải khác DATABASE_URL');

  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'inherit',
  });
}
