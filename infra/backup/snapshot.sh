set -eu
umask 077
export PGPASSWORD="$(cat /keys/aniwhere_backup/password)"
export RESTIC_CACHE_DIR=/tmp/cache
export HOME=/tmp
case "${1:-backup}" in
  locked) : ;;
  drill)
    export RESTIC_REPOSITORY=/tmp/drill
    export RESTIC_PASSWORD="$(head -c 48 /dev/urandom | base64)"
    restic init --quiet ;;
  backup)
    : "${RESTIC_PASSWORD:?Set the repository password}"
    : "${RESTIC_REPOSITORY:?Set a private off-host repository}"
    case "$RESTIC_REPOSITORY" in s3:*|rest:*|azure:*|gs:*) ;; *) exit 2 ;; esac ;;
  *) exit 2 ;;
esac
# Hold the publisher's session lock while capturing both halves of the snapshot.
if [ "${1:-backup}" != locked ]; then
  export SNAPSHOT_MODE="${1:-backup}"
  psql -XAtq -v ON_ERROR_STOP=1 <<'SQL'
SET lock_timeout='60s';
SELECT pg_advisory_lock(21868);
\! sh /snapshot.sh locked
SQL
  test -f /tmp/snapshot-complete || { echo "Snapshot failed" >&2; exit 1; }
  exit
fi
# A dedicated tmpfs keeps plaintext off the image and persistent volumes.
pg_dump --format=custom --no-owner --exclude-table-data=viewer_sessions --exclude-table-data=playback_sessions --exclude-table-data=auth_limits --file=/tmp/catalog.dump
restic backup --json --host aniwhere --tag release /tmp/catalog.dump /objects > /tmp/backup.json
snapshot=$(sed -n 's/.*"snapshot_id":"\([0-9a-f]*\)".*/\1/p' /tmp/backup.json)
test "${#snapshot}" = 64
echo "Snapshot ID $snapshot"
if [ "$SNAPSHOT_MODE" = drill ]; then
  restic check --read-data --quiet
  restic restore "$snapshot" --target /tmp/restore --quiet
  cmp /tmp/catalog.dump /tmp/restore/tmp/catalog.dump
  sh /verify.sh
  diff -qr /objects /tmp/restore/objects
  echo "Encrypted catalog and private object snapshot restored and compared"
else
  restic check --quiet
  echo "Backup completed"
fi
touch /tmp/snapshot-complete
