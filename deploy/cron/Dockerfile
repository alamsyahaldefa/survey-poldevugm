# Scheduled jobs (arch §11): backup, IP/UA retention, admin session cleanup.
# Same major as the db service so pg_dump/pg_restore match the server.
FROM postgres:19-alpine
RUN apk add --no-cache gnupg rclone curl
COPY --chmod=755 *.sh /ops/
COPY crontab /etc/crontabs/root
ENV TZ=UTC
ENTRYPOINT ["/ops/entrypoint.sh"]
