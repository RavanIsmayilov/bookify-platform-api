output "namespace" {
  description = "Namespace that Argo CD deploys Bookify to"
  value       = kubernetes_namespace_v1.bookify.metadata[0].name
}
