#!/usr/bin/env bash
# Run Bookify on a local k3d cluster.
#   scripts/local-cluster.sh up       create the cluster, build and deploy
#   scripts/local-cluster.sh deploy   build and deploy to the current cluster
#   scripts/local-cluster.sh down     delete the cluster and its data
set -euo pipefail

CLUSTER=bookify
NAMESPACE=bookify
HOST=bookify.localhost
IMAGE=bookify-platform-api
CONTEXT="k3d-$CLUSTER"
cd "$(dirname "$0")/.."

require() {
  local tool
  for tool in "$@"; do
    command -v "$tool" >/dev/null || { echo "Missing tool: $tool" >&2; exit 1; }
  done
}

# Every call names the context, so this can never touch another cluster.
kube() { kubectl --context "$CONTEXT" --namespace "$NAMESPACE" "$@"; }

create_secrets() {
  if ! kube get secret bookify-secrets >/dev/null 2>&1; then
    local db_password
    db_password="$(openssl rand -hex 24)"
    kube create secret generic bookify-secrets \
      --from-literal=POSTGRES_PASSWORD="$db_password" \
      --from-literal=DATABASE_URL="postgresql://bookify:$db_password@bookify-postgres:5432/bookify?schema=public" \
      --from-literal=REDIS_PASSWORD="$(openssl rand -hex 24)" \
      --from-literal=JWT_ACCESS_SECRET="$(openssl rand -hex 32)" \
      --from-literal=JWT_REFRESH_SECRET="$(openssl rand -hex 32)" \
      --from-literal=PAYMENTS_WEBHOOK_SECRET="$(openssl rand -hex 32)"
  fi
  if ! kube get secret bookify-tls >/dev/null 2>&1; then
    local dir
    dir="$(mktemp -d)"
    openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=$HOST" \
      -addext "subjectAltName=DNS:$HOST" \
      -keyout "$dir/tls.key" -out "$dir/tls.crt" 2>/dev/null
    kube create secret tls bookify-tls --cert="$dir/tls.crt" --key="$dir/tls.key"
    rm -r "$dir"
  fi
}

deploy() {
  local tag
  tag="local-$(date +%Y%m%d%H%M%S)"
  docker build --tag "$IMAGE:$tag" .
  k3d image import --cluster "$CLUSTER" "$IMAGE:$tag"

  kubectl --context "$CONTEXT" create namespace "$NAMESPACE" --dry-run=client -o yaml |
    kubectl --context "$CONTEXT" apply -f -
  # Reject pods that run as root or ask for extra privileges.
  kubectl --context "$CONTEXT" label namespace "$NAMESPACE" --overwrite \
    pod-security.kubernetes.io/enforce=restricted
  create_secrets

  local monitoring=false
  if kubectl --context "$CONTEXT" get crd podmonitors.monitoring.coreos.com >/dev/null 2>&1; then
    monitoring=true
  fi

  helm upgrade --install bookify deploy/helm/bookify \
    --kube-context "$CONTEXT" --namespace "$NAMESPACE" \
    --set image.repository="$IMAGE" --set image.tag="$tag" \
    --set ingress.tlsSecret=bookify-tls \
    --set monitoring.enabled="$monitoring" \
    --timeout 5m
  # Not helm --wait: the backup volume stays Pending until the first backup uses it.
  local workload
  for workload in statefulset/bookify-postgres statefulset/bookify-redis \
    deployment/bookify-api deployment/bookify-worker; do
    kube rollout status "$workload" --timeout=180s
  done
  kube get pods
  echo "Ready: https://$HOST:8443/docs (self-signed certificate)"
}

case "${1:-}" in
  up)
    require docker k3d kubectl helm openssl
    k3d cluster list "$CLUSTER" >/dev/null 2>&1 ||
      k3d cluster create "$CLUSTER" --port "8080:80@loadbalancer" --port "8443:443@loadbalancer" --wait
    deploy
    ;;
  deploy)
    require docker k3d kubectl helm openssl
    deploy
    ;;
  down)
    require k3d
    k3d cluster delete "$CLUSTER"
    ;;
  *)
    sed -n '2,5s/^# \{0,1\}//p' "$0"
    exit 2
    ;;
esac
