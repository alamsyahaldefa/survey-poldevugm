#!/bin/sh
# busybox crond does not pass the container environment to jobs: snapshot it once.
set -eu
umask 077
export -p > /ops/env.sh
exec crond -f -l 8 -L /dev/stdout
