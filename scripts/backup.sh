#!/usr/bin/env bash
# Database backups on Kubernetes.
#   scripts/backup.sh create           take a backup now
#   scripts/backup.sh list             list the stored backups
#   scripts/backup.sh download [DIR]   copy the newest backup to this computer
#   scripts/backup.sh restore [FILE]   replace the database (newest backup by default)
# BOOKIFY_CONTEXT and BOOKIFY_NAMESPACE select another cluster.
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck source=scripts/lib.sh
source scripts/lib.sh

# Run a command in a short-lived pod that has the backup volume mounted.
with_volume() {
  local pod="bookify-backup-shell-$$"
  # shellcheck disable=SC2064
  trap "kube delete pod --grace-period=1 $pod --ignore-not-found --wait=false >/dev/null" EXIT
  kube apply -f - >/dev/null <<YAML
apiVersion: v1
kind: Pod
metadata: { name: $pod }
spec:
  restartPolicy: Never
  automountServiceAccountToken: false
  securityContext: { runAsNonRoot: true, runAsUser: 70, runAsGroup: 70, fsGroup: 70 }
  containers:
    - name: shell
      image: postgres:16-alpine
      command: [sleep, "600"]
      volumeMounts: [{ name: backups, mountPath: /backups, readOnly: true }]
  volumes:
    - { name: backups, persistentVolumeClaim: { claimName: bookify-backups } }
YAML
  kube wait --for=condition=Ready "pod/$pod" --timeout=120s >/dev/null
  kube exec "$pod" -- "$@"
}

create() {
  local job
  job="bookify-backup-manual-$(date -u +%Y%m%d%H%M%S)"
  kube create job "$job" --from=cronjob/bookify-backup >/dev/null
  run_job "$job"
}

restore() {
  local job api worker
  job="bookify-restore-$(date -u +%Y%m%d%H%M%S)"
  api="$(kube get deployment bookify-api -o jsonpath='{.spec.replicas}')"
  worker="$(kube get deployment bookify-worker -o jsonpath='{.spec.replicas}')"

  log "Stopping the API and worker"
  # Start them again even if the restore fails: the old database is still in place then.
  # shellcheck disable=SC2064
  trap "kube scale deployment bookify-api --replicas=${api/#0/2} >/dev/null;
    kube scale deployment bookify-worker --replicas=${worker/#0/1} >/dev/null" EXIT
  kube scale deployment bookify-api bookify-worker --replicas=0 >/dev/null
  kube wait --for=delete pod -l 'app.kubernetes.io/component in (api, worker)' --timeout=120s >/dev/null

  log "Restoring ${1:-the newest backup}"
  kube create job "$job" --from=cronjob/bookify-restore --dry-run=client -o json |
    kubectl set env --local -f - BACKUP_FILE="${1:-}" -o json |
    kube create -f - >/dev/null
  run_job "$job"
}

case "${1:-}" in
  create) create ;;
  list) with_volume sh -c 'cd /backups && ls -lh -- *.dump' ;;
  download)
    dir="${2:-backups}"
    mkdir -p "$dir"
    with_volume sh -c 'cd /backups && f=$(ls -- *.dump | tail -n 1) && tar cf - "$f" "$f.sha256"' | tar xf - -C "$dir"
    (cd "$dir" && for sum in *.sha256; do shasum -a 256 -c "$sum"; done)
    ;;
  restore)
    if [[ "${BOOKIFY_YES:-}" != 1 ]]; then
      read -rp "Replace the database in $CONTEXT/$NAMESPACE? Data newer than the backup goes offline. Type yes: " answer
      [[ "$answer" == yes ]] || die "Cancelled"
    fi
    restore "${2:-}"
    ;;
  *)
    sed -n '2,7s/^# \{0,1\}//p' "$0"
    exit 2
    ;;
esac
