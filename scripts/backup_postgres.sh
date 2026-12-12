#!/usr/bin/env bash
# Dump the Postgres database from the running docker-compose stack into backups/, optionally copy
# it off this machine, and delete old dumps. Run it from cron (see README, "Backups").
#
#   BACKUP_DIR     where dumps are kept                  (default: backups)
#   KEEP_DAYS      how long dumps are kept               (default: 14)
#   RCLONE_REMOTE  e.g. r2:booking-backups; when set, each dump is also copied there with rclone
set -euo pipefail
cd "$(dirname "$0")/.."

BACKUP_DIR=${BACKUP_DIR:-backups}
KEEP_DAYS=${KEEP_DAYS:-14}
mkdir -p "$BACKUP_DIR"

file="$BACKUP_DIR/booking_app-$(date +%F-%H%M%S).sql.gz"
trap 'rm -f "$file.partial"' EXIT

# --clean --if-exists lets the dump be restored over a running database. The variables are the
# ones the db container already has, so no credentials are needed here.
docker compose exec -T db sh -c 'pg_dump --clean --if-exists -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$file.partial"
gzip -t "$file.partial"          # a truncated dump must never be kept
mv "$file.partial" "$file"       # only complete dumps get the final name
echo "backup written: $file ($(du -h "$file" | cut -f1))"

if [ -n "${RCLONE_REMOTE:-}" ]; then
    rclone copy "$file" "$RCLONE_REMOTE"
    rclone delete "$RCLONE_REMOTE" --min-age "${KEEP_DAYS}d"
fi
find "$BACKUP_DIR" -name 'booking_app-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
