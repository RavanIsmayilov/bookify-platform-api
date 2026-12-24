# Shared settings for the operations scripts. Source it; do not run it.
CONTEXT="${BOOKIFY_CONTEXT:-k3d-bookify}"
NAMESPACE="${BOOKIFY_NAMESPACE:-bookify}"

log() { printf '%s  %s\n' "$(date -u +%H:%M:%S)" "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }

# Every call names the context, so the current kubectl context does not matter.
kube() { kubectl --context "$CONTEXT" --namespace "$NAMESPACE" "$@"; }

sql() { kube exec -i bookify-postgres-0 -- psql -U bookify -d bookify -v ON_ERROR_STOP=1 -At -c "$1"; }

# run_job <job name>: wait for a Job, print its log, and fail if it failed.
run_job() {
  local deadline=$((SECONDS + 600)) status
  while ((SECONDS < deadline)); do
    status="$(kube get job "$1" -o jsonpath='{.status.conditions[?(@.status=="True")].type}')"
    case "$status" in
      *Complete*) kube logs "job/$1" >&2; return 0 ;;
      *Failed*) kube logs "job/$1" >&2; return 1 ;;
    esac
    sleep 2
  done
  die "Job $1 did not finish in time"
}
