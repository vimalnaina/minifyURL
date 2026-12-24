output "api_url" {
  description = "Set as BACKEND_API_URL in Vercel."
  value       = aws_apigatewayv2_api.http.api_endpoint
}

output "backend_jwt_secret" {
  description = "Set as BACKEND_JWT_SECRET in Vercel: terraform output -raw backend_jwt_secret"
  value       = local.jwt_secret
  sensitive   = true
}

output "dynamodb_table" {
  value = aws_dynamodb_table.main.name
}

output "lambda_function" {
  value = aws_lambda_function.api.function_name
}
