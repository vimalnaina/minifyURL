terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 6.75, < 7.0" # key_schema on GSIs
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # State is local by default (terraform.tfstate, git-ignored). It holds the
  # generated JWT secret, so for a team, store it in a private, encrypted S3
  # bucket instead (Terraform >= 1.10 locks with S3 alone, no DynamoDB lock table):
  #
  # backend "s3" {
  #   bucket       = "my-terraform-state-bucket"
  #   key          = "minifyurl/terraform.tfstate"
  #   region       = "us-east-1"
  #   encrypt      = true
  #   use_lockfile = true
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}
