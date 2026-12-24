#!/usr/bin/env bash
# Disaster recovery drill: destroy the database volume, restore it from backup,
# and measure how long that takes and what is lost. Only runs on a k3d cluster.
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck source=scripts/lib.sh
source scripts/lib.sh
[[ "$CONTEXT" == k3d-* ]] || die "The drill destroys data and only runs on a local k3d cluster, not $CONTEXT"

TABLES=(organizations users customers bookings payments audit_logs)
counts() {
  local table
  for table in "${TABLES[@]}"; do echo "$table=$(sql "SELECT count(*) FROM $table")"; done
}

log "1. Back up"
scripts/backup.sh create
backup_time=$SECONDS
before="$(counts)"

log "2. Write a record after the backup, which the restore is expected to lose"
sql "INSERT INTO organizations (id, name, slug, timezone, currency, \"bookingPolicy\", \"updatedAt\")
     VALUES (gen_random_uuid(), 'DR drill', 'dr-drill-$(date +%s)', 'UTC', 'USD', '{}', now())" >/dev/null

log "3. Disaster: delete the database pod and its volume"
data_loss_window=$((SECONDS - backup_time))
start=$SECONDS
kube scale statefulset bookify-postgres --replicas=0 >/dev/null
kube wait --for=delete pod/bookify-postgres-0 --timeout=120s >/dev/null
kube delete pvc data-bookify-postgres-0 >/dev/null

log "4. Recover: new empty database, then restore"
kube scale statefulset bookify-postgres --replicas=1 >/dev/null
kube rollout status statefulset/bookify-postgres --timeout=180s >/dev/null
BOOKIFY_YES=1 scripts/backup.sh restore
kube rollout status deployment/bookify-api --timeout=180s >/dev/null
kube rollout status deployment/bookify-worker --timeout=180s >/dev/null
recovery=$((SECONDS - start))

log "5. Verify"
after="$(counts)"
result=PASSED
[[ "$before" == "$after" ]] || result=FAILED

cat <<REPORT
Disaster recovery drill: $result
Date:                     $(date -u +%Y-%m-%dT%H:%MZ)
Recovery time (RTO):      ${recovery}s from volume loss to a ready API and worker
Data loss window (RPO):   ${data_loss_window}s in this drill; up to 24h with the daily schedule
Rows after the restore:   $(echo "$after" | paste -sd ' ' -)
Rows at backup time:      $(echo "$before" | paste -sd ' ' -)
REPORT
[[ "$result" == PASSED ]]
