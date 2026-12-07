#!/bin/sh
# Đưa dữ liệu demo về như ban đầu bằng cách chạy lại seed (xoá sạch rồi sinh lại, ngày tháng tính theo hôm nay).
# Cần vì tài khoản demo công khai trong README: ai cũng đăng nhập được và có thể sửa, xoá dữ liệu.
#
# Đặt lịch chạy 3 giờ sáng mỗi ngày trên VPS (crontab -e):
#   0 3 * * * /duong-dan-toi/demo-ban-nong-san/deploy/reset-demo.sh >> $HOME/phusa-reset.log 2>&1
set -eu
cd "$(dirname "$0")/.."
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T api npx prisma db seed
echo "$(date '+%Y-%m-%d %H:%M:%S') Đã đưa dữ liệu demo về ban đầu"
