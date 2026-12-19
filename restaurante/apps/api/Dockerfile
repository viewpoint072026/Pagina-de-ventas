# syntax=docker/dockerfile:1.7
# Imagen de la API del restaurante. Se construye desde la carpeta restaurante/:
#   docker build -f apps/api/Dockerfile -t restaurante-api .
# Targets:
#   runtime (por defecto) · servidor NestJS, solo dependencias de producción, usuario sin privilegios.
#   tools               · incluye la CLI de Prisma y ts-node: migraciones y scripts (seed, create-admin).

FROM node:22-bookworm-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates tini \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Instalación completa (dev incluidas) para compilar y generar el cliente de Prisma.
FROM base AS build
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/api/prisma apps/api/prisma
RUN npm ci -w @restaurante/api --include-workspace-root
COPY apps/api apps/api
RUN npm run build -w @restaurante/api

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
RUN npm ci --omit=dev -w @restaurante/api --include-workspace-root --ignore-scripts \
 && rm -rf node_modules/typescript node_modules/prisma

FROM base AS runtime
ENV NODE_ENV=production PORT=4001
COPY --from=prod-deps /app/node_modules ./node_modules
# Cliente de Prisma generado (incluye el motor de consultas para Debian/OpenSSL 3).
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY apps/api/package.json ./apps/api/
WORKDIR /app/apps/api
# Fotos subidas desde el panel (tarea 2) (monta aquí un volumen persistente o usa STORAGE_LOCAL_DIR).
RUN mkdir -p storage && chown node:node storage
USER node
EXPOSE 4001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4001)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/main.js"]
