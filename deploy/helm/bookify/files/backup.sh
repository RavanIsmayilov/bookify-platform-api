#!/bin/sh
# Dump the database, prove that the dump is readable, then remove old dumps.
set -eu

# Network policies can take a few seconds to admit a new pod.
attempt=0
until pg_isready --quiet; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 30 ] || { echo "PostgreSQL is not reachable" >&2; exit 1; }
  sleep 2
done

cd /backups
file="bookify-$(date -u +%Y%m%dT%H%M%SZ).dump"

# Write to a temporary name so an interrupted dump never looks complete.
trap 'rm -f "$file.partial"' EXIT
pg_dump --format=custom --file="$file.partial" "$PGDATABASE"
pg_restore --list "$file.partial" | grep -q 'TABLE DATA public bookings'
mv "$file.partial" "$file"
sha256sum "$file" >"$file.sha256"

find . -name 'bookify-*.dump*' -mtime "+$RETENTION_DAYS" -delete
echo "Created $file ($(du -h "$file" | cut -f1))"
