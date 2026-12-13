#!/bin/sh
# Builds the backend and web images on this machine and loads them into Docker on the server
# over SSH, so the server never builds (no npm/Vite load on a small or shared VM) and needs no
# registry. Run from any directory of the repository:
#   ./deploy/scripts/push-images.sh <ssh-target> <public-domain>
#   e.g. ./deploy/scripts/push-images.sh deploy@203.0.113.10 www.example.com
#
# Only committed code is shipped: the images are built from `git archive HEAD`, so uncommitted
# changes and untracked or ignored files (.env*, uploads, backups, node_modules) never leave
# this machine. Secrets stay in .env.production on the server, which this script never sends.
#
# Then on the server, start the stack without --build (add -f docker-compose.behind-proxy.yml
# on a VM shared with other sites):
#   docker compose -f docker-compose.prod.yml --env-file .env.production up -d
set -eu

TARGET=${1:?usage: $0 <ssh-target> <public-domain>}
PUBLIC_DOMAIN=${2:?usage: $0 <ssh-target> <public-domain>}

cd "$(git rev-parse --show-toplevel)"
REV=$(git rev-parse --short HEAD)
if [ -n "$(git status --porcelain)" ]; then
  echo "! Uncommitted changes are NOT included: building commit $REV as committed."
fi

# Build for the server's CPU (a Mac is usually arm64, a VM usually amd64).
case "$(ssh "$TARGET" uname -m)" in
  x86_64 | amd64) PLATFORM=linux/amd64 ;;
  aarch64 | arm64) PLATFORM=linux/arm64 ;;
  *) echo "Unsupported server architecture" >&2; exit 1 ;;
esac

SRC=$(mktemp -d)
trap 'rm -rf "$SRC"' EXIT
git archive HEAD backend frontend | tar -x -C "$SRC"

echo "→ Building $REV for $PLATFORM (public site: https://$PUBLIC_DOMAIN)"
docker build --platform "$PLATFORM" -t jumba-online/backend -t "jumba-online/backend:$REV" "$SRC/backend"
docker build --platform "$PLATFORM" \
  --build-arg VITE_PUBLIC_SITE_URL="https://$PUBLIC_DOMAIN" \
  -t jumba-online/web -t "jumba-online/web:$REV" "$SRC/frontend"

# The :REV tags stay on the server, so a rollback is: docker tag jumba-online/web:<old> jumba-online/web
echo "→ Loading images on $TARGET"
docker save jumba-online/backend "jumba-online/backend:$REV" jumba-online/web "jumba-online/web:$REV" \
  | gzip | ssh "$TARGET" 'gunzip | docker load'

echo "✓ Images for $REV are on $TARGET. Restart the stack there with: docker compose ... up -d"
