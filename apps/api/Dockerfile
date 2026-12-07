# Ảnh Docker cho API NestJS.
# Build từ THƯ MỤC GỐC repo vì npm workspaces dùng chung một package-lock.json:
#   docker build -f apps/api/Dockerfile .
#
# Cố ý giữ đơn giản (một tầng, giữ cả devDependencies): ảnh to hơn chút nhưng có sẵn
# prisma CLI (chạy migrate khi khởi động) và tsx + faker (chạy seed để đưa dữ liệu demo về ban đầu).
FROM node:22-bookworm-slim

# Prisma cần openssl
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Cài thư viện trước, chép mã nguồn sau: sửa code không phải cài lại thư viện (tận dụng cache của Docker)
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/prisma.config.ts apps/api/
COPY apps/api/prisma apps/api/prisma
RUN npm ci -w apps/api

COPY apps/api apps/api
RUN npm run build -w apps/api

WORKDIR /app/apps/api
# Giờ Việt Nam: seed tính "hôm nay" theo giờ máy
ENV NODE_ENV=production TZ=Asia/Ho_Chi_Minh
# Không chạy bằng root
USER node
EXPOSE 5100

# Cập nhật cấu trúc CSDL (chỉ chạy các migration chưa chạy) rồi mới bật API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
