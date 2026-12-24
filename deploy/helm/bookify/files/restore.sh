#!/bin/sh
# Restore BACKUP_FILE (default: the newest) into a new database, then swap it in.
# The current database is renamed, not dropped, so a wrong restore can be undone.
# The API and worker must be stopped first; scripts/backup.sh restore does that.
set -eu

# Network policies can take a few seconds to admit a new pod.
attempt=0
until pg_isready --quiet; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 30 ] || { echo "PostgreSQL is not reachable" >&2; exit 1; }
  sleep 2
done

cd /backups
file="${BACKUP_FILE:-}"
if [ -z "$file" ]; then
  file="$(find . -name 'bookify-*.dump' | sort | tail -n 1)"
  file="${file#./}"
fi
[ -f "$file" ] || { echo "Backup not found: ${file:-none}" >&2; exit 1; }
sha256sum -c "$file.sha256"

stamp="$(date -u +%Y%m%d%H%M%S)"
incoming="bookify_restore_$stamp"
previous="bookify_before_$stamp"

createdb --maintenance-db=postgres "$incoming"
if ! pg_restore --exit-on-error --no-owner --dbname="$incoming" "$file"; then
  dropdb --maintenance-db=postgres "$incoming"
  exit 1
fi
psql --dbname=postgres --set=ON_ERROR_STOP=1 <<SQL
SELECT count(pg_terminate_backend(pid)) AS closed_connections
  FROM pg_stat_activity WHERE datname = '$PGDATABASE';
BEGIN;
ALTER DATABASE "$PGDATABASE" RENAME TO "$previous";
ALTER DATABASE "$incoming" RENAME TO "$PGDATABASE";
COMMIT;
SQL
echo "Restored $file. The previous database is kept as $previous."
