# Everything Bookify needs on a cluster before Argo CD deploys it.

resource "kubernetes_namespace_v1" "bookify" {
  metadata {
    name = var.namespace
    labels = {
      # Reject pods that run as root or ask for extra privileges.
      "pod-security.kubernetes.io/enforce" = "restricted"
    }
  }
}

resource "random_password" "this" {
  for_each = toset(["postgres", "redis", "jwt_access", "jwt_refresh", "webhook"])
  length   = 48
  special  = false # The database password is part of a URL.
}

resource "kubernetes_secret_v1" "bookify" {
  metadata {
    name      = "bookify-secrets"
    namespace = kubernetes_namespace_v1.bookify.metadata[0].name
  }

  data = {
    POSTGRES_PASSWORD       = random_password.this["postgres"].result
    DATABASE_URL            = "postgresql://bookify:${random_password.this["postgres"].result}@bookify-postgres:5432/bookify?schema=public"
    REDIS_PASSWORD          = random_password.this["redis"].result
    JWT_ACCESS_SECRET       = random_password.this["jwt_access"].result
    JWT_REFRESH_SECRET      = random_password.this["jwt_refresh"].result
    PAYMENTS_WEBHOOK_SECRET = random_password.this["webhook"].result
  }
}

resource "helm_release" "argocd" {
  name             = "argocd"
  repository       = "https://argoproj.github.io/argo-helm"
  chart            = "argo-cd"
  version          = var.argocd_chart_version
  namespace        = "argocd"
  create_namespace = true
  timeout          = 600
  values           = [file("${path.module}/argocd-values.yaml")]
}
