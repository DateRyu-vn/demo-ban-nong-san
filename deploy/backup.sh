#!/bin/sh
# Sao lưu CSDL ra file nén trong thư mục backups/ (giữ 14 bản gần nhất).
# Khôi phục:  gunzip -c backups/<file>.sql.gz | docker compose --env-file .env.production -f docker-compose.prod.yml exec -T db psql -U <POSTGRES_USER> <POSTGRES_DB>
set -eu
cd "$(dirname "$0")/.."
. ./.env.production
mkdir -p backups
file="backups/phusa-$(date +%Y%m%d-%H%M%S).sql.gz"
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > "$file"
ls -1t backups/phusa-*.sql.gz | tail -n +15 | xargs -r rm --
echo "Đã sao lưu: $file"
