# syntax=docker/dockerfile:1.7
# Imagen de la API de la tienda. Se construye desde la raíz del repositorio:
#   docker build -f apps/api/Dockerfile -t tienda-api .
# Targets:
#   runtime (por defecto) · servidor NestJS, solo dependencias de producción, usuario sin privilegios.
#   tools               · incluye la CLI de Prisma y ts-node: migraciones y scripts (seed, create-admin).

FROM node:22-bookworm-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates tini \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Instalación completa (dev incluidas) para compilar y generar el cliente de Prisma.
FROM base AS build
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/api/prisma apps/api/prisma
RUN npm ci -w @tienda/api --include-workspace-root
COPY apps/api apps/api
RUN npm run build -w @tienda/api

# Migraciones (prisma migrate deploy) y scripts administrativos.
FROM build AS tools
ENV NODE_ENV=production
WORKDIR /app/apps/api
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

# Solo dependencias de producción de la API.
FROM base AS prod-deps
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev -w @tienda/api --include-workspace-root --ignore-scripts \
 && rm -rf node_modules/typescript node_modules/prisma

FROM base AS runtime
ENV NODE_ENV=production PORT=4000
COPY --from=prod-deps /app/node_modules ./node_modules
# Paquetes que npm no eleva a la raíz (p. ej. nodemailer con versión fijada) quedan en el workspace.
COPY --from=prod-deps /app/apps/api/node_modules ./apps/api/node_modules
# Cliente de Prisma generado (incluye el motor de consultas para Debian/OpenSSL 3).
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY apps/api/package.json ./apps/api/
WORKDIR /app/apps/api
# Fotos subidas desde el panel (monta aquí un volumen persistente o usa STORAGE_LOCAL_DIR).
RUN mkdir -p storage && chown node:node storage
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/main.js"]
