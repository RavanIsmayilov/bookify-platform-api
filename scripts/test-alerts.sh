#!/usr/bin/env bash
# Check the alert rules from the Helm chart and run their unit tests with promtool.
set -euo pipefail
cd "$(dirname "$0")/.."

dir="$(mktemp -d)"
trap 'rm -r "$dir"' EXIT

sed -e 's/__NAME__/bookify/g' -e 's/__NAMESPACE__/bookify/g' \
  -e "s#__RUNBOOK__#$(sed -n 's/^  runbookUrl: //p' deploy/helm/bookify/values.yaml)#g" \
  deploy/helm/bookify/files/alerts.yaml >"$dir/rules.yaml"
cp deploy/monitoring/tests/alerts.test.yaml "$dir/"
chmod -R a+rX "$dir"

promtool() {
  docker run --rm --volume "$dir:/rules:ro" --workdir /rules --entrypoint promtool \
    prom/prometheus:v3.5.0 "$@"
}
promtool check rules rules.yaml
promtool test rules alerts.test.yaml
