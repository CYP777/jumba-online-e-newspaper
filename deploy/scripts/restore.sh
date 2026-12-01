#!/bin/sh
# Restores a backup made by backup.sh. Run from the repository root on the server:
#   ./deploy/scripts/restore.sh backups/mongo-YYYYMMDD-HHMMSS.archive.gz [backups/uploads-YYYYMMDD-HHMMSS.tar.gz]
# WARNING: replaces the current database collections (and uploaded files, if an archive is given).
set -eu
COMPOSE="docker compose -f docker-compose.prod.yml --env-file ${ENV_FILE:-.env.production}"
MONGO_ARCHIVE=$(realpath "${1:?usage: restore.sh <mongo-archive.gz> [uploads.tar.gz]}")
UPLOADS_ARCHIVE=${2:+$(realpath "$2")}
cd "$(dirname "$0")/../.."

printf 'This will overwrite the live database%s. Type "restore" to continue: ' "${UPLOADS_ARCHIVE:+ and uploaded files}"
read -r answer
[ "$answer" = "restore" ] || { echo "Aborted."; exit 1; }

$COMPOSE stop api worker
$COMPOSE exec -T backup sh -c 'mongorestore --uri="$MONGODB_URI" --archive --gzip --drop' < "$MONGO_ARCHIVE"

if [ -n "$UPLOADS_ARCHIVE" ]; then
  # The api service mounts the uploads volume read-write at /app/uploads.
  $COMPOSE run --rm --no-deps -T --entrypoint sh api -c 'find /app/uploads -mindepth 1 -delete && tar -xzf - -C /app/uploads' < "$UPLOADS_ARCHIVE"
fi
$COMPOSE start api worker
echo "Restore complete."
