# Ảnh Docker cho web Next.js (trang quản trị + trang công khai).
# Build từ THƯ MỤC GỐC repo:  docker build -f apps/web/Dockerfile --build-arg SITE_URL=https://... .
FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
# --ignore-scripts: không chạy "prisma generate" của gói api (web không cần)
RUN npm ci -w apps/web --ignore-scripts

COPY apps/web apps/web

# Địa chỉ gốc của trang được ghi vào các trang dựng sẵn lúc build (link tuyệt đối cho SEO)
ARG SITE_URL=http://localhost:5101
ENV SITE_URL=$SITE_URL NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production
RUN cd apps/web && npx next build && chown -R node:node .next

WORKDIR /app/apps/web
USER node
EXPOSE 5101
CMD ["npx", "next", "start", "-p", "5101"]
