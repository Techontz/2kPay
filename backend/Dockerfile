# 2kPay API (Laravel) — one image, three roles: web (HTTP), worker (queue), scheduler.
# Build:  docker build -t 2kpay-api .
# Run:    docker run -e ROLE=web ... 2kpay-api

FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-scripts --no-autoloader --prefer-dist
COPY . .
RUN composer dump-autoload --no-dev --optimize --classmap-authoritative

FROM dunglas/frankenphp:1-php8.4-alpine
RUN install-php-extensions pdo_pgsql pgsql intl zip pcntl opcache \
 && apk add --no-cache tini
WORKDIR /app
ENV APP_ENV=production APP_DEBUG=false LOG_CHANNEL=stderr LOG_LEVEL=info \
    SERVER_NAME=:8000 PHP_INI_SCAN_DIR=":/usr/local/etc/php/conf.d:/app/docker/php"
COPY --from=vendor /app /app
COPY docker/php.ini /app/docker/php/zz-2kpay.ini
COPY docker/entrypoint.sh /usr/local/bin/2kpay-entrypoint
RUN chmod +x /usr/local/bin/2kpay-entrypoint \
 && rm -f .env && mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
 && chown -R www-data:www-data storage bootstrap/cache /config/caddy /data/caddy
USER www-data
EXPOSE 8000
ENTRYPOINT ["/sbin/tini", "--", "2kpay-entrypoint"]
CMD ["web"]
