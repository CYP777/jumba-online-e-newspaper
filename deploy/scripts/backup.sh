#!/bin/sh
# Runs inside the `backup` service: MongoDB dump + uploaded files, with retention.
set -eu
STAMP=$(date -u +%Y%m%d-%H%M%S)
DIR=/backups
mkdir -p "$DIR"

echo "[backup] $STAMP starting"
mongodump --uri="$MONGODB_URI" --archive="$DIR/mongo-$STAMP.archive.gz" --gzip --quiet
tar -czf "$DIR/uploads-$STAMP.tar.gz" -C /srv/uploads .

# Keep the last BACKUP_KEEP_DAYS days.
find "$DIR" -type f \( -name 'mongo-*.archive.gz' -o -name 'uploads-*.tar.gz' \) -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
echo "[backup] $STAMP done: $(ls -1 "$DIR" | wc -l) files kept"
