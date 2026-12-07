// Cấu hình Prisma CLI (thay cho khoá "prisma" trong package.json, sắp bị bỏ ở Prisma 7).
// Biến môi trường (DATABASE_URL) được nạp từ ../../.env bởi dotenv-cli trong các script npm.
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
});
