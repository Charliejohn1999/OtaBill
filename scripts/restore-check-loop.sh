#!/bin/sh
set -eu

RESTORE_CHECK_INTERVAL_SECONDS="${RESTORE_CHECK_INTERVAL_SECONDS:-604800}"
RESTORE_CHECK_ONCE="${RESTORE_CHECK_ONCE:-0}"
RESTORE_HEALTHCHECK_URL="${RESTORE_HEALTHCHECK_URL:-}"

notify_healthcheck() {
  result="$1"
  [ -z "$RESTORE_HEALTHCHECK_URL" ] && return 0
  suffix=""
  [ "$result" = "failure" ] && suffix="/fail"
  wget -q -T 10 -O /dev/null "${RESTORE_HEALTHCHECK_URL}${suffix}" || true
}

while true; do
  run_status=0
  if /bin/sh /usr/local/bin/test-postgres-restore.sh; then
    notify_healthcheck success
  else
    run_status=1
    notify_healthcheck failure
  fi
  [ "$RESTORE_CHECK_ONCE" = "1" ] && exit "$run_status"
  sleep "$RESTORE_CHECK_INTERVAL_SECONDS"
done
