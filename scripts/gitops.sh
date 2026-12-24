#!/usr/bin/env bash
# Deploy Bookify the GitOps way: Terraform prepares the cluster, Argo CD deploys.
#   scripts/gitops.sh up       create the k3d cluster, run Terraform, hand over to Argo CD
#   scripts/gitops.sh status   show what Argo CD has deployed
#   scripts/gitops.sh ui       open a tunnel to Argo CD and print the login
# It uses its own cluster but the same ports as scripts/local-cluster.sh, so run one at a time.
# REVISION and IMAGE (repository:tag, already on this computer) deploy something other than main.
set -euo pipefail
cd "$(dirname "$0")/.."

CLUSTER=bookify-gitops
export BOOKIFY_CONTEXT="k3d-$CLUSTER"
# shellcheck source=scripts/lib.sh
source scripts/lib.sh
argo() { kubectl --context "$CONTEXT" --namespace argocd "$@"; }

up() {
  k3d cluster list "$CLUSTER" >/dev/null 2>&1 ||
    k3d cluster create "$CLUSTER" --port "8080:80@loadbalancer" --port "8443:443@loadbalancer" --wait

  terraform -chdir=infra/terraform init -input=false
  terraform -chdir=infra/terraform apply -input=false -auto-approve -var "kube_context=$CONTEXT"

  if [[ -n "${IMAGE:-}" ]]; then
    k3d image import --cluster "$CLUSTER" "$IMAGE"
    argo apply --dry-run=client -o json -f deploy/argocd/application.yaml |
      jq --arg repo "${IMAGE%:*}" --arg tag "${IMAGE##*:}" --arg revision "${REVISION:-main}" '
        .spec.source.targetRevision = $revision
        | .spec.source.helm.parameters = [
            {name: "image.repository", value: $repo}, {name: "image.tag", value: $tag}]' |
      argo apply -f -
  else
    argo apply -f deploy/argocd/application.yaml
  fi

  argo wait application/bookify --for=jsonpath='{.status.sync.status}'=Synced --timeout=300s
  argo wait application/bookify --for=jsonpath='{.status.health.status}'=Healthy --timeout=300s
  status
}

status() {
  argo get application bookify \
    -o custom-columns='SYNC:.status.sync.status,HEALTH:.status.health.status,REVISION:.status.sync.revision,IMAGES:.status.summary.images'
  kube get pods
}

case "${1:-}" in
  up) up ;;
  status) status ;;
  ui)
    echo "https://localhost:8081  user: admin  password: $(argo get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 --decode)"
    argo port-forward service/argocd-server 8081:443
    ;;
  *)
    sed -n '2,5s/^# \{0,1\}//p' "$0"
    exit 2
    ;;
esac
