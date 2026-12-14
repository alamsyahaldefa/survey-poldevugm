#!/bin/sh
# pg_dump (custom format) -> gzip -> gpg AES256 (passphrase BACKUP_ENCRYPTION_KEY)
# -> /backups (local copy, 7 days) -> object storage (30 days) when BACKUP_S3_* is set.
set -eu
. /ops/lib.sh
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY is required}"
umask 077
name="survei-$(date -u +%Y%m%dT%H%M%SZ).dump.gz.gpg"
tmp="/backups/.$name.part"
pg_dump -h "${PGHOST:-db}" -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -Z 0 --no-owner \
  | gzip -6 \
  | gpg --batch --yes --quiet --symmetric --cipher-algo AES256 --pinentry-mode loopback \
      --passphrase-fd 3 -o "$tmp" 3<<PASS
$BACKUP_ENCRYPTION_KEY
PASS
mv "$tmp" "/backups/$name"
size=$(wc -c < "/backups/$name")
find /backups -name 'survei-*.gpg' -mtime +7 -delete
if s3_enabled; then
  s3_env
  rclone copyto --s3-no-check-bucket "/backups/$name" "store:$BACKUP_S3_BUCKET/${BACKUP_S3_PREFIX:-survei}/$name"
  rclone delete --min-age 30d "store:$BACKUP_S3_BUCKET/${BACKUP_S3_PREFIX:-survei}/"
  log info backup "uploaded" "\"file\":\"$name\",\"bytes\":$size"
else
  log warn backup "object storage not configured; local copy only" "\"file\":\"$name\",\"bytes\":$size"
fi
