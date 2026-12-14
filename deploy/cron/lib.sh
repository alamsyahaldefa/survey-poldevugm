#!/bin/sh
# Shared helpers. Logs are one JSON object per line, never IPs, answers or secrets.
log() { # level job msg [extra-json]
  printf '{"ts":"%s","level":"%s","job":"%s","msg":"%s"%s}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$1" "$2" "$3" "${4:+,$4}"
}
psql_q() { psql -h "${PGHOST:-db}" -U "$POSTGRES_USER" -d "${DB:-$POSTGRES_DB}" -v ON_ERROR_STOP=1 -Atq "$@"; }
# rclone remote "store:" from BACKUP_S3_* (no config file on disk).
s3_enabled() { [ -n "${BACKUP_S3_BUCKET:-}" ] && [ -n "${BACKUP_S3_KEY:-}" ]; }
s3_env() {
  export RCLONE_CONFIG_STORE_TYPE=s3 RCLONE_CONFIG_STORE_PROVIDER="${BACKUP_S3_PROVIDER:-Other}" \
    RCLONE_CONFIG_STORE_ENDPOINT="${BACKUP_S3_ENDPOINT:-}" RCLONE_CONFIG_STORE_REGION="${BACKUP_S3_REGION:-}" \
    RCLONE_CONFIG_STORE_ACCESS_KEY_ID="$BACKUP_S3_KEY" RCLONE_CONFIG_STORE_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET" \
    RCLONE_CONFIG_STORE_NO_CHECK_BUCKET=true
}
