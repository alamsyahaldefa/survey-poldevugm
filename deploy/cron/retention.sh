#!/bin/sh
# IP/UA retention (project rules, arch §11): blank both 30 days after the survey closeAt.
set -eu
. /ops/lib.sh
n=$(psql_q -c "WITH s AS (SELECT \"closeAt\" FROM survey_settings WHERE id = 1),
 u AS (UPDATE response_meta SET \"ipAddress\" = NULL, \"userAgent\" = NULL
       WHERE (SELECT \"closeAt\" FROM s) IS NOT NULL
         AND now() > (SELECT \"closeAt\" FROM s) + interval '30 days'
         AND (\"ipAddress\" IS NOT NULL OR \"userAgent\" IS NOT NULL) RETURNING 1)
 SELECT count(*) FROM u")
log info retention "done" "\"cleared\":$n"
