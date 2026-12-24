#!/usr/bin/env bash
# Build backend/dist/lambda.zip for the Lambda Python 3.12 arm64 runtime.
#
# Works on macOS and Linux without Docker: pip downloads prebuilt manylinux
# aarch64 wheels instead of compiling for the build machine.
set -euo pipefail

cd "$(dirname "$0")/.."
BUILD_DIR=dist/build
rm -rf "$BUILD_DIR" dist/lambda.zip
mkdir -p "$BUILD_DIR"

python3 -m pip install \
  --quiet \
  --requirement requirements.txt \
  --target "$BUILD_DIR" \
  --platform manylinux2014_aarch64 \
  --implementation cp \
  --python-version 3.12 \
  --only-binary=:all: \
  --upgrade

cp -R app "$BUILD_DIR/app"

# Drop files the runtime never needs: smaller zip, faster cold start.
find "$BUILD_DIR" -type d -name "__pycache__" -prune -exec rm -rf {} +
find "$BUILD_DIR" -type d -name "tests" -prune -exec rm -rf {} +

# Fixed timestamps make the zip reproducible: an unchanged build gives the same
# hash, so `terraform apply` does not redeploy the Lambda for nothing.
find "$BUILD_DIR" -exec touch -t 198001010000 {} +
(cd "$BUILD_DIR" && find . -type f | LC_ALL=C sort | zip -q -X -D ../lambda.zip -@)
echo "Built $(pwd)/dist/lambda.zip ($(du -h dist/lambda.zip | cut -f1))"
