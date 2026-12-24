"""Create the table in DynamoDB Local.

    docker compose up -d
    python -m scripts.create_local_table
"""

import boto3

from app.core.config import get_settings
from app.db.schema import create_table


def main() -> None:
    s = get_settings()
    if not s.dynamodb_endpoint_url:
        raise SystemExit("DYNAMODB_ENDPOINT_URL is not set: refusing to create a table in real AWS.")
    ddb = boto3.resource("dynamodb", region_name=s.aws_region, endpoint_url=s.dynamodb_endpoint_url)
    if s.table_name in [t.name for t in ddb.tables.all()]:
        print(f"Table {s.table_name} already exists")
        return
    create_table(ddb, s.table_name)
    print(f"Created table {s.table_name} at {s.dynamodb_endpoint_url}")


if __name__ == "__main__":
    main()
