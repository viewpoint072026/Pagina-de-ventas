#!/bin/bash
# Visita todas las páginas para que dejen los datos de ejemplo con que se compilan y tomen los reales.
# Se corre después de cada `docker compose up -d --build`. Ver docs/restaurante/despliegue.md
#   ./calentar.sh [opciones extra de curl]
set -euo pipefail
cd "$(dirname "$0")"
sitio=https://$(sed -n 's/^SITE_DOMAIN=\([^ #]*\).*/\1/p' .env)

# Una página guardada se renueva cuando alguien la pide pasado un minuto; la siguiente visita ya ve la nueva.
# La primera vuelta renueva el mapa del sitio y las demás recorren también platos y eventos.
for vuelta in 1 2 3; do
  paginas=$(curl -fsS "$@" "$sitio/sitemap.xml" | grep -o '<loc>[^<]*' | cut -c6-)
  echo "Vuelta $vuelta de 3: $(wc -l <<< "$paginas") páginas"
  xargs -n1 -P4 curl -fsS "$@" -o /dev/null <<< "$paginas" || echo "Alguna página no respondió bien (ver arriba)."
  sleep 3
done
