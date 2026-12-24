# Email alerts when actual spend passes 80% of the budget or forecast spend
# passes 100%. This alerts only; it does not stop resources. The hard limits
# are API Gateway throttling and, optionally, Lambda reserved concurrency.
#
# The budget counts only resources tagged Project=<var.project>. The provider's
# default_tags put that tag on everything this config creates, so other
# workloads in the same AWS account are not counted.
#
# One-time step: activate "Project" as a cost allocation tag in Billing → Cost
# allocation tags. The tag appears there up to 24h after the first resources
# exist. Until it is activated, the budget sees $0 and never alerts.
resource "aws_budgets_budget" "monthly" {
  count = var.budget_alert_email == "" ? 0 : 1

  name         = "${local.name}-monthly"
  budget_type  = "COST"
  limit_amount = var.monthly_budget_usd
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  cost_filter {
    name   = "TagKeyValue"
    values = [format("user:Project$%s", var.project)]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = [var.budget_alert_email]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = [var.budget_alert_email]
  }
}
