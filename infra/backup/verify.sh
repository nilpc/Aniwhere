set -eu
# Compare durable records to the origin while the publication lock is held.
counts="SELECT count(*),count(*) FILTER (WHERE published),count(*) FILTER (WHERE assets IS NOT NULL) FROM episode_media"
expected=$(psql -XAtq -v ON_ERROR_STOP=1 -c "$counts")
unset PGPASSWORD
export PGHOST=/tmp/isolated-socket PGDATABASE=postgres PGUSER=restorecheck
mkdir -m 700 "$PGHOST"
initdb --locale=C --encoding=UTF8 --auth-local=trust --auth-host=reject --username="$PGUSER" -D /tmp/pgcheck >/dev/null
pg_ctl -D /tmp/pgcheck -o "-k $PGHOST -c listen_addresses=''" -l /tmp/restore.log -w start >/dev/null
trap 'pg_ctl -D /tmp/pgcheck -m fast -w stop >/dev/null' EXIT
pg_restore --no-owner --no-acl --exit-on-error --single-transaction -d postgres /tmp/restore/tmp/catalog.dump
read_db() { psql -XAtq -v ON_ERROR_STOP=1 -c "$1"; }
test "$(read_db "$counts")" = "$expected"
test "$(read_db 'SELECT (SELECT count(*) FROM viewer_sessions)+(SELECT count(*) FROM playback_sessions)+(SELECT count(*) FROM auth_limits)')" = 0
read_db 'SELECT unnest(assets) FROM episode_media' >/tmp/objects-to-check
while IFS= read -r asset; do
  case "$asset" in *[!a-z0-9.-]*|""|.*) exit 1 ;; esac
  version=$(printf '%s' "$asset" | cut -c 1-36)
  test -s "/tmp/restore/objects/objects/$version/$asset" || { echo "Missing restored media object" >&2; exit 1; }
done </tmp/objects-to-check
echo "Restored PostgreSQL in tmpfs, verified publication counts, excluded sessions and media references"
