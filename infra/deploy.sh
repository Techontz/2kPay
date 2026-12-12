#!/usr/bin/env bash
# Deploy 2kPay to AWS (af-south-1). Run from this folder after signing in to AWS and starting Docker.
set -euo pipefail
cd "$(dirname "$0")"
REGION=af-south-1

command -v aws >/dev/null || { echo "Install the AWS CLI v2 first: https://aws.amazon.com/cli/"; exit 1; }
command -v docker >/dev/null && docker info >/dev/null 2>&1 || { echo "Start Docker Desktop first (images are built locally)."; exit 1; }

ACCOUNT=$(aws sts get-caller-identity --query Account --output text) || { echo "Not signed in to AWS. Run: aws configure sso   (or aws configure)"; exit 1; }
STATUS=$(aws account get-region-opt-status --region-name "$REGION" --query RegionOptStatus --output text 2>/dev/null || echo UNKNOWN)
if [ "$STATUS" != "ENABLED" ] && [ "$STATUS" != "ENABLED_BY_DEFAULT" ]; then
  echo "Region $REGION (Cape Town) is $STATUS for account $ACCOUNT."
  echo "Enable it in the AWS console: Account > AWS Regions > Africa (Cape Town) > Enable, wait until it shows Enabled, then rerun."
  exit 1
fi

# One random token shared by CloudFront and the load balancer, created once and kept out of git.
if [ ! -f cdk.context.json ] || ! grep -q originVerifyToken cdk.context.json; then
  printf '{\n  "originVerifyToken": "%s"\n}\n' "$(openssl rand -hex 32)" > cdk.context.json
  echo "Created cdk.context.json (keep it: changing the token redeploys CloudFront)."
fi

npm ci --silent
export CDK_DEFAULT_ACCOUNT="$ACCOUNT" CDK_DEFAULT_REGION="$REGION"
npx cdk bootstrap "aws://$ACCOUNT/$REGION"
npx cdk deploy --require-approval broadening --outputs-file outputs.json
echo
echo "Done. Site: $(grep -o '"SiteUrl": *"[^"]*"' outputs.json | cut -d'"' -f4)"
echo "Next steps: infra/README.md (Claude API key, first staff account)."
