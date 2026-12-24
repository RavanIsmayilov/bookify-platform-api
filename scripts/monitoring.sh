#!/usr/bin/env bash
# Prometheus, Alertmanager, Grafana, Loki and Alloy on the local k3d cluster.
#   scripts/monitoring.sh install   install or update the stack
#   scripts/monitoring.sh grafana   open a tunnel to Grafana and print the login
#   scripts/monitoring.sh check     verify that metrics, alerts and logs arrive
set -euo pipefail

CONTEXT=k3d-bookify
NAMESPACE=monitoring
cd "$(dirname "$0")/.."

kube() { kubectl --context "$CONTEXT" --namespace "$NAMESPACE" "$@"; }
chart() {
  helm upgrade --install "$1" "$2" --version "$3" --kube-context "$CONTEXT" \
    --namespace "$NAMESPACE" --create-namespace \
    --values "deploy/monitoring/$1.yaml" --wait --timeout 8m
}
# Query a service through the Kubernetes API, so no port has to be opened.
query() { kube get --raw "/api/v1/namespaces/$NAMESPACE/services/$1/proxy/$2"; }

retry() {
  local description="$1" attempt
  shift
  for attempt in $(seq 1 30); do
    if "$@" >/dev/null 2>&1; then echo "OK: $description"; return; fi
    sleep 5
  done
  echo "FAILED: $description" >&2
  return 1
}
metrics_arrive() { query prometheus-prometheus:9090 'api/v1/query?query=up%7Bjob%3D%22bookify%22%7D' | grep -q '"1"\]'; }
alerts_loaded() { query prometheus-prometheus:9090 'api/v1/rules' | grep -q BookifyHighErrorRate; }
logs_arrive() { query loki:3100 'loki/api/v1/query_range?query=%7Bnamespace%3D%22bookify%22%7D&limit=1' | grep -q '"stream"'; }

case "${1:-}" in
  install)
    chart prometheus oci://ghcr.io/prometheus-community/charts/kube-prometheus-stack 96.9.5
    chart loki oci://ghcr.io/grafana-community/helm-charts/loki 22.6.1
    chart alloy oci://ghcr.io/grafana/helm-charts/alloy 1.17.0
    echo "Now run scripts/local-cluster.sh deploy to turn on Bookify's metrics and alerts."
    ;;
  grafana)
    echo "http://localhost:3001  user: admin  password: $(kube get secret prometheus-grafana -o jsonpath='{.data.admin-password}' | base64 --decode)"
    kube port-forward service/prometheus-grafana 3001:80
    ;;
  check)
    retry "Prometheus scrapes Bookify" metrics_arrive
    retry "Alert rules are loaded" alerts_loaded
    retry "Loki receives Bookify logs" logs_arrive
    ;;
  *)
    sed -n '2,5s/^# \{0,1\}//p' "$0"
    exit 2
    ;;
esac
