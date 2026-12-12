#!/bin/sh
# Roles: web | worker | scheduler | artisan <args>
set -e
cd /app

# Configuration comes from the environment (ECS task definition + Secrets Manager); never from a baked .env.
php artisan storage:link >/dev/null 2>&1 || true   # public/storage → storage/app/public (logos on a single server)
php artisan config:cache >/dev/null
php artisan route:cache >/dev/null
php artisan view:cache >/dev/null 2>&1 || true

case "${1:-web}" in
  web)
    # Safe to run on every start: --isolated takes a lock so only one task migrates; seeders are idempotent
    # and in production only load the catalogue, assistant knowledge and the first partner (no demo data).
    if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
      # --isolated needs the cache_locks table, which the first migration creates: fall back on a fresh database.
      php artisan migrate --force --isolated || php artisan migrate --force
      php artisan db:seed --force
    fi
    exec frankenphp php-server --listen ":8000" --root /app/public
    ;;
  worker)
    exec php artisan queue:work --sleep=1 --tries=1 --max-time=3600 --memory=192
    ;;
  scheduler)
    exec php artisan schedule:work
    ;;
  artisan)
    shift
    exec php artisan "$@"
    ;;
  *)
    exec "$@"
    ;;
esac
