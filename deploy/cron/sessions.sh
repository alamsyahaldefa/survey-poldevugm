#!/bin/sh
set -eu
. /ops/lib.sh
n=$(psql_q -c "WITH d AS (DELETE FROM admin_sessions WHERE \"expiresAt\" < now() RETURNING 1) SELECT count(*) FROM d")
log info sessions "done" "\"deleted\":$n"
