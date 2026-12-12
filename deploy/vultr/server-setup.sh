#!/usr/bin/env bash
# One-time server preparation (Ubuntu 24.04, run as root). Idempotent.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update -q
apt-get -yq upgrade
apt-get install -yq docker.io docker-compose-v2 docker-buildx ufw unattended-upgrades fail2ban rsync
systemctl enable --now docker

# Security updates install themselves.
dpkg-reconfigure -f noninteractive unattended-upgrades

# Firewall: SSH and web only.
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

# SSH: keys only.
sed -ri 's/^#?PasswordAuthentication .*/PasswordAuthentication no/; s/^#?KbdInteractiveAuthentication .*/KbdInteractiveAuthentication no/' /etc/ssh/sshd_config
rm -f /etc/ssh/sshd_config.d/*cloudimg*.conf 2>/dev/null || true
systemctl reload ssh || systemctl reload sshd || true

# 2 GB swap so image builds never run out of memory.
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Nightly database backup at 02:30, keep 14 days.
mkdir -p /var/backups/2kpay
cat > /etc/cron.d/2kpay-backup <<'CRON'
30 2 * * * root cd /opt/2kpay/deploy/vultr && docker compose exec -T db pg_dump -U twokpay -d twokpay | gzip > /var/backups/2kpay/db-$(date +\%F).sql.gz && find /var/backups/2kpay -name 'db-*.sql.gz' -mtime +14 -delete
CRON

mkdir -p /opt/2kpay
echo "server ready"
