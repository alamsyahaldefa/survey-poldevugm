#!/bin/sh
# Restore an encrypted backup into a database (default: a scratch DB, never production).
#   restore.sh <file|latest|s3:NAME> [target_db]
# target_db defaults to "restore_check" (dropped and recreated). Restoring into
# $POSTGRES_DB needs RESTORE_INTO_PRODUCTION=yes and the app stopped (docs/runbook.md).
set -eu
. /ops/env.sh
. /ops/lib.sh
export PGPASSWORD="$POSTGRES_PASSWORD"
src="${1:?usage: restore.sh <file|latest|s3:NAME> [target_db]}"
target="${2:-restore_check}"
if [ "$target" = "$POSTGRES_DB" ] && [ "${RESTORE_INTO_PRODUCTION:-}" != yes ]; then
  echo "refusing to restore into $POSTGRES_DB without RESTORE_INTO_PRODUCTION=yes" >&2; exit 2
fi
case "$src" in
  latest) file=$(ls -1 /backups/survei-*.gpg | sort | tail -1) ;;
  s3:*) s3_env; file="/backups/.restore-${src#s3:}"
        rclone copyto "store:$BACKUP_S3_BUCKET/${BACKUP_S3_PREFIX:-survei}/${src#s3:}" "$file" ;;
  *) file="$src" ;;
esac
DB=postgres psql_q -c "DROP DATABASE IF EXISTS \"$target\" WITH (FORCE)" -c "CREATE DATABASE \"$target\""
gpg --batch --quiet --decrypt --pinentry-mode loopback --passphrase-fd 3 "$file" 3<<PASS \
  | gunzip | pg_restore -h "${PGHOST:-db}" -U "$POSTGRES_USER" -d "$target" --no-owner --exit-on-error
$BACKUP_ENCRYPTION_KEY
PASS
for t in responses response_meta consent_declines admin_users audit_log survey_settings; do
  printf '%s=%s ' "$t" "$(DB="$target" psql_q -c "SELECT count(*) FROM $t")"
done; echo
log info restore "done" "\"target\":\"$target\""
