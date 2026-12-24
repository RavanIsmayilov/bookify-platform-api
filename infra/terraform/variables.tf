variable "kubeconfig" {
  description = "Path of the kubeconfig file"
  type        = string
  default     = "~/.kube/config"
}

variable "kube_context" {
  description = "Context to deploy to. Required on purpose, so that nothing lands on the wrong cluster."
  type        = string
}

variable "namespace" {
  description = "Namespace for Bookify"
  type        = string
  default     = "bookify"
}

variable "argocd_chart_version" {
  description = "Version of the argo-cd Helm chart"
  type        = string
  default     = "10.20.14"
}
