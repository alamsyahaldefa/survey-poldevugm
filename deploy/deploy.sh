#!/bin/sh
# Server side of a release (arch §14). Run from ~/survei-kementrans:
#   deploy/deploy.sh <image-ref>    e.g. ghcr.io/owner/repo:v1.2.0  (pipeline)
#   deploy/deploy.sh --build         build the image here (manual fallback)
# Steps: get image -> tag as survei-kementrans/app:latest -> migrate deploy -> up -d.
# Migrations are additive while the survey runs, so rolling back = deploy the previous tag.
set -eu
cd "$(dirname "$0")/.."
DC="sudo docker compose"
ref="${1:?usage: deploy/deploy.sh <image-ref>|--build}"
if [ "$ref" = --build ]; then
  $DC build app
  ref=local-build
else
  sudo docker pull "$ref"
  sudo docker tag "$ref" survei-kementrans/app:latest
fi
$DC build cron
$DC run --rm migrate
$DC up -d --wait app cron
prev=$(cat .release 2>/dev/null || echo none)
echo "$ref" > .release
echo "$(date -u +%FT%TZ) $prev -> $ref" >> .release-history
echo "deployed $ref (previous: $prev)"
