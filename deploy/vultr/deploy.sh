#!/usr/bin/env bash
# Deploy (or update) 2kPay on the Vultr server from this Mac.
#   ./deploy.sh <server-ip> [images.tar.gz]
# With an images file (built on the Mac for linux/amd64), the small server only loads them instead of building.
set -euo pipefail
IP="${1:?usage: ./deploy.sh <server-ip> [images.tar.gz]}"
IMAGES="${2:-}"
KEY="$HOME/.ssh/2kpay_deploy"
SSH="ssh -i $KEY -o StrictHostKeyChecking=accept-new root@$IP"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HOST="${SITE_HOST:-2kpay-${IP//./-}.sslip.io}"   # real domain (SITE_HOST=2kpay.co.tz), or a free sslip.io name that resolves to the server

rsync -az --delete -e "ssh -i $KEY -o StrictHostKeyChecking=accept-new" \
  --exclude node_modules --exclude vendor --exclude .next --exclude .git --exclude 'cdk.out' \
  --exclude '.env' --exclude '.env.*' --exclude 'storage/app/*' --exclude 'storage/logs/*' \
  --exclude 'storage/framework/*' --exclude 'bootstrap/cache/*.php' \
  --exclude 'deploy/vultr/.env' \
  "$ROOT/backend" "$ROOT/web" "$ROOT/deploy" "root@$IP:/opt/2kpay/"

if [ -n "$IMAGES" ]; then
  echo "uploading images ($(du -h "$IMAGES" | cut -f1))"
  ssh -i "$KEY" "root@$IP" 'gunzip -c | docker load' < "$IMAGES"
fi

# Secrets are generated ON the server once and never leave it.
$SSH bash -s "$HOST" "${IMAGES:+prebuilt}${PREBUILT:+prebuilt}" <<'REMOTE'
set -euo pipefail
HOST="$1"
PREBUILT="${2:-}"
cd /opt/2kpay/deploy/vultr
if [ -f .env ] && ! grep -q "^SITE_HOST=$HOST$" .env; then
  # Domain changed: update the public addresses, keep every secret.
  sed -i "s|^SITE_HOST=.*|SITE_HOST=$HOST|; s|^APP_URL=.*|APP_URL=https://$HOST/api|; s|^TWOK_WEB_URL=.*|TWOK_WEB_URL=https://$HOST|" .env
  echo "switched to $HOST"
fi
if [ ! -f .env ]; then
  rnd() { tr -dc 'A-Za-z0-9' </dev/urandom | head -c "$1"; }
  cat > .env <<ENV
SITE_HOST=$HOST
APP_NAME=2kPay
APP_ENV=production
APP_DEBUG=false
APP_KEY=$(rnd 32)
APP_URL=https://$HOST/api
TWOK_WEB_URL=https://$HOST
LOG_CHANNEL=stderr
DB_CONNECTION=pgsql
DB_HOST=db
DB_PORT=5432
DB_DATABASE=twokpay
DB_USERNAME=twokpay
DB_PASSWORD=$(rnd 40)
DB_SSLMODE=disable
CACHE_STORE=database
SESSION_DRIVER=database
QUEUE_CONNECTION=database
MAIL_MAILER=log
TWOK_SANDBOX_PROVIDER_SECRET=$(rnd 48)
TWOK_BEHIND_CLOUDFRONT=true
TWOK_VIEWER_HEADER=X-Viewer-Address
TWOK_STATS_COUNT_SANDBOX=true
ANTHROPIC_API_KEY=
ENV
  chmod 600 .env
  echo "created .env with fresh secrets"
fi
if [ -z "$PREBUILT" ]; then docker compose build --pull; fi
docker compose up -d --no-build --remove-orphans
docker image prune -f >/dev/null
docker compose ps
REMOTE
echo
echo "Deployed: https://$HOST"
