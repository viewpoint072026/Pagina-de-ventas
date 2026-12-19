# syntax=docker/dockerfile:1.7
# Imagen del sitio del restaurante (Next.js en modo standalone). Desde la carpeta restaurante/:
#   docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://api.mirestaurante.co -t restaurante-web .
# Las variables NEXT_PUBLIC_* quedan incrustadas en el bundle del navegador: se construye una imagen por entorno.

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
# El postinstall de la raíz genera el cliente de Prisma; aquí no hace falta.
RUN npm ci -w @restaurante/web --include-workspace-root --ignore-scripts
COPY apps/web apps/web
ARG NEXT_PUBLIC_API_URL=http://localhost:4001
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3001
ARG NEXT_PUBLIC_RESTAURANT_NAME="Casa Leña"
# casual | gourmet | rapida | cafe
ARG NEXT_PUBLIC_RESTAURANT_THEME=casual
ARG NEXT_PUBLIC_WHATSAPP=573001234567
ARG NEXT_PUBLIC_PHONE="+57 601 555 0123"
ARG NEXT_PUBLIC_CONTACT_EMAIL=hola@casalena.example.co
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} NEXT_PUBLIC_RESTAURANT_NAME=${NEXT_PUBLIC_RESTAURANT_NAME} \
    NEXT_PUBLIC_RESTAURANT_THEME=${NEXT_PUBLIC_RESTAURANT_THEME} NEXT_PUBLIC_WHATSAPP=${NEXT_PUBLIC_WHATSAPP} NEXT_PUBLIC_PHONE=${NEXT_PUBLIC_PHONE} \
    NEXT_PUBLIC_CONTACT_EMAIL=${NEXT_PUBLIC_CONTACT_EMAIL}
RUN npm run build -w @restaurante/web

FROM base AS runtime
ENV NODE_ENV=production PORT=3001 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
