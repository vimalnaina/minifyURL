# One table for everything (single-table design). The key layout is documented
# in backend/app/db/dynamo.py. The local copy for dev and tests is
# backend/app/db/schema.py: keep the two in sync.
#
# Cost: on-demand mode means no idle cost. You pay per request (us-east-1:
# about $0.625 per million write units and $0.125 per million read units)
# plus $0.25/GB-month for storage beyond the 25 GB free tier. A hobby-sized
# project typically costs well under $1/month.
resource "aws_dynamodb_table" "main" {
  name         = local.table_name
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "PK"
  range_key    = "SK"

  attribute {
    name = "PK"
    type = "S"
  }
  attribute {
    name = "SK"
    type = "S"
  }
  attribute {
    name = "GSI1PK"
    type = "S"
  }
  attribute {
    name = "GSI1SK"
    type = "S"
  }
  attribute {
    name = "GSI2PK"
    type = "S"
  }
  attribute {
    name = "GSI2SK"
    type = "S"
  }

  # A user's links, newest first.
  global_secondary_index {
    name = "GSI1"
    key_schema {
      attribute_name = "GSI1PK"
      key_type       = "HASH"
    }
    key_schema {
      attribute_name = "GSI1SK"
      key_type       = "RANGE"
    }
    projection_type = "KEYS_ONLY" # click_count updates then cost no GSI writes
  }

  # All links and all users, for the admin panel.
  global_secondary_index {
    name = "GSI2"
    key_schema {
      attribute_name = "GSI2PK"
      key_type       = "HASH"
    }
    key_schema {
      attribute_name = "GSI2SK"
      key_type       = "RANGE"
    }
    projection_type = "KEYS_ONLY"
  }

  # Click events, unique-visitor markers and rate-limit counters set
  # `expires_at`, and DynamoDB deletes them for free once it has passed.
  # Cost cap: on-demand tables scale without limit unless you cap them.
  # Requests above these per-second rates are throttled instead of billed.
  on_demand_throughput {
    max_read_request_units  = var.dynamodb_max_read_units
    max_write_request_units = var.dynamodb_max_write_units
  }

  ttl {
    attribute_name = "expires_at"
    enabled        = true
  }

  point_in_time_recovery {
    enabled = var.enable_pitr
  }

  deletion_protection_enabled = var.deletion_protection
  # Encryption at rest is on by default with an AWS-owned key, which costs
  # nothing. A customer-managed KMS key would cost $1/month plus requests.
}
