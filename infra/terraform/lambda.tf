# FastAPI runs on Lambda through Mangum. arm64 (Graviton) costs about 20% less
# than x86. Packaging is a zip, not a container image, so there is no ECR
# repository to pay for.
#
# There is deliberately NO VPC. Lambda reaches DynamoDB over its public HTTPS
# endpoint, authenticated by IAM. Putting the function in a VPC would need a
# NAT Gateway (about $32/month) or VPC endpoints, which would be most of this
# project's bill.

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${local.name}-api"
  retention_in_days = var.log_retention_days
}

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "lambda" {
  name               = "${local.name}-api"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

# Least privilege: only the item operations the code uses, only on this table.
data "aws_iam_policy_document" "lambda" {
  statement {
    sid = "DynamoDB"
    actions = [
      "dynamodb:GetItem",
      "dynamodb:PutItem",
      "dynamodb:UpdateItem",
      "dynamodb:DeleteItem",
      "dynamodb:Query",
      "dynamodb:BatchGetItem",
    ]
    resources = [
      aws_dynamodb_table.main.arn,
      "${aws_dynamodb_table.main.arn}/index/*",
    ]
  }

  statement {
    sid       = "Logs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.api.arn}:*"]
  }
}

resource "aws_iam_role_policy" "lambda" {
  name   = "${local.name}-api"
  role   = aws_iam_role.lambda.id
  policy = data.aws_iam_policy_document.lambda.json
}

resource "aws_lambda_function" "api" {
  function_name = "${local.name}-api"
  role          = aws_iam_role.lambda.arn

  runtime       = "python3.12"
  architectures = ["arm64"]
  handler       = "app.main.handler"

  filename         = var.lambda_zip_path
  source_code_hash = filebase64sha256(var.lambda_zip_path)

  memory_size                    = var.lambda_memory_mb
  timeout                        = 10
  reserved_concurrent_executions = var.lambda_reserved_concurrency

  logging_config {
    log_format = "Text"
    log_group  = aws_cloudwatch_log_group.api.name
  }

  environment {
    variables = {
      APP_ENV              = "prod"
      TABLE_NAME           = aws_dynamodb_table.main.name
      JWT_SECRET           = local.jwt_secret
      ADMIN_EMAILS         = join(",", var.admin_emails)
      SHORT_DOMAIN         = var.short_domain
      ANON_DAILY_LIMIT     = tostring(var.anon_daily_limit)
      USER_DAILY_LIMIT     = tostring(var.user_daily_limit)
      CLICK_RETENTION_DAYS = tostring(var.click_retention_days)
    }
  }

  depends_on = [aws_iam_role_policy.lambda]
}
