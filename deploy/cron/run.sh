#!/bin/sh
# Runs one job with the container environment; optional ping to BACKUP_PING_URL (healthchecks-style).
. /ops/env.sh
. /ops/lib.sh
export PGPASSWORD="$POSTGRES_PASSWORD"
job="$1"
if /ops/"$job".sh; then
  [ "$job" = backup ] && [ -n "${BACKUP_PING_URL:-}" ] && curl -fsS -m 10 "$BACKUP_PING_URL" >/dev/null 2>&1
  exit 0
fi
log error "$job" "failed"
[ "$job" = backup ] && [ -n "${BACKUP_PING_URL:-}" ] && curl -fsS -m 10 "$BACKUP_PING_URL/fail" >/dev/null 2>&1
exit 1
