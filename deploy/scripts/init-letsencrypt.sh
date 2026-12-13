#!/bin/sh
# First-time HTTPS setup. Nginx cannot start without a certificate, so this:
#   1. creates a temporary self-signed certificate,
#   2. starts Nginx (which serves the ACME challenge on port 80),
#   3. requests one Let's Encrypt certificate covering PUBLIC_DOMAIN and ADMIN_DOMAIN,
#   4. reloads Nginx with it. Renewal afterwards is automatic (certbot + nginx services).
# Usage: ./deploy/scripts/init-letsencrypt.sh [--self-signed]   (--self-signed: stop after step 1, for local testing)
set -eu
cd "$(dirname "$0")/../.."
ENV_FILE=${ENV_FILE:-.env.production}
case "$ENV_FILE" in /*) ;; *) ENV_FILE="./$ENV_FILE" ;; esac
COMPOSE="docker compose -f docker-compose.prod.yml --env-file $ENV_FILE"
# shellcheck disable=SC1090
. "$ENV_FILE"
: "${PUBLIC_DOMAIN:?}" "${ADMIN_DOMAIN:?}"
LIVE=/etc/letsencrypt/live/jumba-online

echo "→ Creating temporary self-signed certificate for $PUBLIC_DOMAIN, $ADMIN_DOMAIN"
$COMPOSE run --rm --no-deps --entrypoint sh certbot -c "
  mkdir -p $LIVE && openssl req -x509 -nodes -newkey rsa:2048 -days 30 \
    -keyout $LIVE/privkey.pem -out $LIVE/fullchain.pem \
    -subj '/CN=$PUBLIC_DOMAIN' -addext 'subjectAltName=DNS:$PUBLIC_DOMAIN,DNS:$ADMIN_DOMAIN' 2>/dev/null"

if [ "${1:-}" = "--self-signed" ]; then
  echo "✓ Self-signed certificate installed (browsers will warn). Start the stack with: $COMPOSE up -d --build"
  exit 0
fi
: "${LETSENCRYPT_EMAIL:?set LETSENCRYPT_EMAIL in $ENV_FILE}"

echo "→ Starting Nginx"
# No --build: use images already loaded by push-images.sh; Compose still builds when none exist.
$COMPOSE up -d nginx

echo "→ Requesting Let's Encrypt certificate"
$COMPOSE run --rm --no-deps --entrypoint sh certbot -c "rm -rf $LIVE /etc/letsencrypt/archive/jumba-online /etc/letsencrypt/renewal/jumba-online.conf"
$COMPOSE run --rm --no-deps --entrypoint certbot certbot certonly --webroot -w /var/www/certbot \
  --cert-name jumba-online -d "$PUBLIC_DOMAIN" -d "$ADMIN_DOMAIN" \
  --email "$LETSENCRYPT_EMAIL" --agree-tos --no-eff-email --non-interactive

echo "→ Reloading Nginx"
$COMPOSE exec nginx nginx -s reload
echo "✓ HTTPS ready. Start everything with: $COMPOSE up -d"
