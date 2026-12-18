#!/bin/sh
# Mise à jour de ParcSignal : nouvelle image, landing à jour, redémarrage.
# Usage : cd /opt/parcsignal && sh update.sh
set -e
cd "$(dirname "$0")"
docker compose pull
IMAGE=ghcr.io/emmanueltaochy/parcsignal:latest
# Landing (servie par nginx) et fichiers de déploiement, tirés de la nouvelle image.
rm -rf landing.new && mkdir landing.new
docker run --rm --entrypoint tar "$IMAGE" -C /app/landing -c . | tar -x -C landing.new
rm -rf landing && mv landing.new landing
docker run --rm --entrypoint tar "$IMAGE" -C /app/deploy -c nginx-parcsignal.conf update.sh | tar -x
docker compose up -d
docker image prune -f
echo "ParcSignal à jour."
