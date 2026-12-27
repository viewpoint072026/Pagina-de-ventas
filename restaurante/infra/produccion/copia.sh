#!/bin/bash
# Guarda la base de datos y las fotos en copias/ y borra las copias de más de 14 días.
# Cómo programarla y restaurarla: docs/restaurante/despliegue.md
set -euo pipefail
umask 077
cd "$(dirname "$0")"
mkdir -p copias
hoy=$(date +%F)
# Se escribe con otro nombre y se renombra al final: una copia a medias no reemplaza a una buena.
docker compose exec -T postgres pg_dump -U restaurante -Fc restaurante > copias/base.parcial
mv copias/base.parcial "copias/base-$hoy.dump"
docker compose exec -T api tar -cz -C /app/apps/api/storage . > copias/fotos.parcial
mv copias/fotos.parcial "copias/fotos-$hoy.tar.gz"
find copias -type f -mtime +14 -delete
