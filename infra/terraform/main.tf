locals {
  name       = "${var.project}-${var.environment}"
  table_name = local.name
  jwt_secret = var.jwt_secret != "" ? var.jwt_secret : random_password.jwt_secret.result
}

# Shared secret: Vercel signs requests with it, the Lambda verifies them.
resource "random_password" "jwt_secret" {
  length  = 48
  special = false
}
