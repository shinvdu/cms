#!/usr/bin/env bash
set -euo pipefail

# 每日备份 SQLite（热备份）与 uploads，保留 14 天。
# crontab: 0 3 * * * /var/www/cms/deploy/backup.sh >> /var/log/cms-backup.log 2>&1

APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
DB_FILE="${DB_FILE:-$APP_DIR/server/data/cms.db}"
UPLOAD_DIR="${UPLOAD_DIR:-$APP_DIR/server/uploads}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB_FILE" ]; then
  echo "[backup] 数据库不存在：$DB_FILE" >&2
  exit 1
fi

sqlite3 "$DB_FILE" ".backup '$BACKUP_DIR/cms-$STAMP.db'"
tar -czf "$BACKUP_DIR/uploads-$STAMP.tar.gz" -C "$(dirname "$UPLOAD_DIR")" "$(basename "$UPLOAD_DIR")"

find "$BACKUP_DIR" -maxdepth 1 -type f -mtime +"$RETENTION_DAYS" -delete

echo "[backup] 完成：$BACKUP_DIR/cms-$STAMP.db、uploads-$STAMP.tar.gz"