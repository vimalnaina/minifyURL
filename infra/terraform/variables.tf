variable "project" {
  description = "Name prefix for every resource."
  type        = string
  default     = "minifyurl"
}

variable "environment" {
  description = "Environment name, e.g. prod or staging."
  type        = string
  default     = "prod"
}

variable "aws_region" {
  description = "AWS region. us-east-1 sits next to Vercel's default function region (iad1), so each Vercel -> API hop stays in the same area."
  type        = string
  default     = "us-east-1"
}

# ---------------------------------------------------------------- app config

variable "lambda_zip_path" {
  description = "Path to the zip built by backend/scripts/build_lambda.sh."
  type        = string
  default     = "../../backend/dist/lambda.zip"
}

variable "short_domain" {
  description = "Public host of your short links (your Vercel domain, e.g. minifyurl.vercel.app). The API uses it to refuse shortening its own links."
  type        = string
}

variable "admin_emails" {
  description = "Emails promoted to admin when they sign in."
  type        = list(string)
  default     = []
}

variable "jwt_secret" {
  description = "Shared secret between Vercel and the API. Leave empty to generate one, then read it with `terraform output -raw backend_jwt_secret`."
  type        = string
  default     = ""
  sensitive   = true
}

variable "anon_daily_limit" {
  description = "Links per IP per day for signed-out users."
  type        = number
  default     = 10
}

variable "user_daily_limit" {
  description = "Links per signed-in user per day."
  type        = number
  default     = 200
}

variable "click_retention_days" {
  description = "Days to keep raw click events. Daily aggregates are kept for 400 days. DynamoDB TTL deletes expired items for free."
  type        = number
  default     = 90
}

# ---------------------------------------------------------------- cost guards

variable "lambda_memory_mb" {
  description = "Lambda memory, which also sets its CPU share. 512 MB gives FastAPI a quick cold start at about $0.0000007 per 100 ms on arm64."
  type        = number
  default     = 512
}

variable "lambda_reserved_concurrency" {
  description = "Hard cap on concurrent Lambda executions (-1 = no cap). New AWS accounts often have a concurrency quota of 10, which makes any reservation fail, so it is off by default."
  type        = number
  default     = -1
}

variable "api_throttle_rate" {
  description = "Steady-state requests per second allowed by API Gateway. This is the main guard against a runaway bill."
  type        = number
  default     = 50
}

variable "api_throttle_burst" {
  description = "Burst requests allowed by API Gateway."
  type        = number
  default     = 100
}

variable "dynamodb_max_read_units" {
  description = "Most read request units per second the table may use (-1 = unlimited)."
  type        = number
  default     = 300
}

variable "dynamodb_max_write_units" {
  description = "Most write request units per second the table may use (-1 = unlimited). A click costs about 5 writes, so 150 allows about 30 clicks/second."
  type        = number
  default     = 150
}

variable "log_retention_days" {
  description = "CloudWatch log retention. With no retention set, logs are kept (and billed) forever."
  type        = number
  default     = 14
}

variable "enable_pitr" {
  description = "DynamoDB point-in-time recovery: 35 days of continuous backups for about $0.20/GB-month."
  type        = bool
  default     = false
}

variable "deletion_protection" {
  description = "Protect the DynamoDB table from `terraform destroy`."
  type        = bool
  default     = true
}

variable "budget_alert_email" {
  description = "Email for AWS Budget alerts. Empty = no budget. The first two budgets in an account are free."
  type        = string
  default     = ""
}

variable "monthly_budget_usd" {
  description = "Monthly cost (USD) that triggers the budget alerts."
  type        = string
  default     = "5"
}
