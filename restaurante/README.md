# Casa Leña · Página de restaurante

Segunda página del catálogo de View Point: un restaurante ficticio abierto todo el día («Cocina de fuego, café y barra») que sirve de plantilla para cualquier tipo de restaurante. El plan completo y la investigación están en [`docs/restaurante/investigacion-y-plan.md`](../docs/restaurante/investigacion-y-plan.md).

| Parte | Tecnología | Carpeta |
| --- | --- | --- |
| Sitio (web) | Next.js 15, React 19, Tailwind 4 | `apps/web` |
| API | NestJS 11, Prisma 6, PostgreSQL 16 | `apps/api` |

Es la misma tecnología de la tienda Cami y Nick, en un monorepo propio (npm workspaces) para que ambos proyectos no se mezclen.

## Estado

| Tarea | Estado |
| --- | --- |
| 1. Base del proyecto y diseño | ✅ Este README |
| 2. Modelo de datos, API base y panel | Pendiente |
| 3 a 10 | Pendientes (ver el plan) |

Las secciones que todavía no existen (menú, reservas, pedidos, eventos…) muestran «Próximamente» para que la navegación funcione desde ya.

## Puesta en marcha (desarrollo)

Requisitos: Node 22 y Docker (o un PostgreSQL 16 propio). Los puertos son distintos a los de la tienda para poder correr las dos a la vez.

```bash
cd restaurante
npm install
docker compose up -d                          # PostgreSQL en el puerto 5433 (bases restaurante y restaurante_test) + Mailpit (8026)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
npm run dev:api                               # http://localhost:4001/health
npm run dev:web                               # http://localhost:3001
```

Guía de estilo con los cuatro temas: http://localhost:3001/guia-de-estilo (en inglés: `/en/style-guide`).

## Diseño

**Identidad Casa Leña:** carbón `#1C1A17`, crema `#F6F1E7`, terracota `#C4622D`, oliva `#6B7046` y oro viejo `#B8955A`. Títulos en Fraunces y texto en Manrope (la misma de la tienda).

Los colores de las utilidades de Tailwind son **semánticos** (`bg-bg`, `text-fg`, `bg-primary`, `text-muted`, `bg-inverse`…) y se definen en `apps/web/src/app/globals.css`. Cada tema los reemplaza con `[data-theme="…"]`, así que los componentes no cambian entre temas:

| Tema | Para | Paleta y forma | Acción principal |
| --- | --- | --- | --- |
| `casual` (por defecto) | Restaurante casual, Casa Leña | Crema, terracota y oliva; Fraunces; botones redondeados | Reservar |
| `gourmet` | Alta cocina, menú de degustación | Negro y oro viejo; Cormorant Garamond; esquinas rectas y mayúsculas espaciadas | Reservar |
| `rapida` | Comida rápida | Blanco, rojo y amarillo; Archivo en mayúsculas | Ordenar |
| `cafe` | Cafeterías y panaderías | Crema clara y café; Fraunces; formas muy redondeadas | Ordenar |

El tema se elige con `NEXT_PUBLIC_RESTAURANT_THEME` (en la tarea 2 pasa al panel). Además del color, cada tema define en `src/lib/themes.ts` qué botón va primero (Reservar u Ordenar) y el orden de las secciones del inicio, que usará la tarea 7. Contraste comprobado en los cuatro: texto ≥ 4.5:1 sobre su fondo.

Componentes de la base:

- **Header**: franja superior con «Abierto ahora», dirección, teléfono e idioma; menú principal; botones Reservar y Ordenar; menú móvil.
- **Barra móvil fija** con Reservar, Ordenar y Llamar (lo que más convierte en celular).
- **Botón flotante de WhatsApp** con mensaje inicial en el idioma de la página.
- **Footer** con dirección, horario agrupado, contacto, enlaces, datos legales y medios de pago.
- **Estado «Abierto ahora»**: se calcula con la hora de Bogotá (UTC−5), soporta horarios después de medianoche.
- Utilidades: `btn-primary`, `btn-outline`, `btn-accent`, `btn-ghost`, `btn-on-image`, `field`, `label`, `card`, `tag`, `eyebrow`, `h-display`, `container-x`, `section-y`, y la etiqueta de plato `DishTag` (vegetariano, vegano, sin gluten, picante, nuevo, más pedido, agotado).

## Idiomas (ES / EN)

- Español sin prefijo (`/reservas`) e inglés con `/en` y rutas traducidas (`/en/reservations`). Las páginas viven una sola vez en `app/[lang]/…` con nombres en español; `src/middleware.ts` traduce la URL.
- `/es/...` redirige a la versión sin prefijo y `/en/reservas` a `/en/reservations`, para que cada página tenga una sola URL.
- El botón ES/EN abre la misma página en el otro idioma y guarda la elección en la cookie `NEXT_LOCALE`.
- Textos fijos en `src/i18n/dictionaries/es.json` y `en.json` (una prueba verifica que tengan las mismas claves). En servidor: `resolveLocale(params)`; en cliente: `useI18n()` → `{ lang, t, href }`.
- Cada página declara `canonical` y `hreflang` con `alternates(rutaInterna, lang)`.

**Al crear una sección nueva:** agrega su carpeta en `app/[lang]/`, su segmento en inglés en `src/i18n/routes.ts` (`SEGMENTS_EN`), sus textos en los dos diccionarios y quítala de `UPCOMING_SECTIONS` en `src/lib/site.ts`.

## Pruebas

```bash
npm test          # web (rutas, diccionarios, horario) + API (unitarias y e2e; usa la base restaurante_test)
npm run lint      # web
npm run build     # API y web
```

La CI (`.github/workflows/restaurante.yml`) corre lo anterior y construye las imágenes Docker solo cuando cambia la carpeta `restaurante/`.

## Producción

Imágenes Docker (desde `restaurante/`):

```bash
docker build -f apps/api/Dockerfile -t restaurante-api .
docker build -f apps/api/Dockerfile --target tools -t restaurante-api-tools .   # migraciones
docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://api.mirestaurante.co \
  --build-arg NEXT_PUBLIC_SITE_URL=https://mirestaurante.co --build-arg NEXT_PUBLIC_RESTAURANT_THEME=casual -t restaurante-web .
```

Antes de publicar, reemplaza la dirección, el NIT y los datos legales de demostración en `apps/web/src/lib/site.ts` (en la tarea 2 pasan al panel).

## Contenido de demostración

Nombre, dirección, teléfono y horario son ficticios. Las fotos son de Unsplash (licencia libre) y se cargan desde su CDN.
