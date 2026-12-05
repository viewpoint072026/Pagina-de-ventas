# NOVA ATELIER · Tienda de moda en línea

Tienda de ropa con estética premium (negro, blanco, grises y acentos metálicos) para Colombia: precios en COP, pagos con Wompi, Mercado Pago, PayU o contra entrega, y un panel de administración independiente.

| Parte | Tecnología | Carpeta |
| --- | --- | --- |
| Tienda (web) | Next.js 15, React 19, Tailwind 4 | `apps/web` |
| API | NestJS 11, Prisma 6, PostgreSQL 16 | `apps/api` |

## Puesta en marcha (desarrollo)

Requisitos: Node 22, Docker (o un PostgreSQL 16 propio).

```bash
npm install
docker compose up -d                      # PostgreSQL (bases tienda y tienda_test) + Mailpit
cp apps/api/.env.example apps/api/.env    # ajusta JWT_ACCESS_SECRET
cp apps/web/.env.example apps/web/.env.local
npm run db:migrate                        # crea las tablas
npm run db:seed                           # catálogo de demostración
npm run create-admin -w @tienda/api -- admin@mitienda.co "TuClaveSegura1" Nombre Apellido
npm run dev:api                           # http://localhost:4000
npm run dev:web                           # http://localhost:3000  ·  panel: /admin
```

## Productos de demostración

El seed crea 42 productos, 8 categorías, 6 marcas ficticias, 4 colecciones, reseñas y 2 cupones (`BIENVENIDA10`, `ENVIOGRATIS`). Todos están marcados con `isDemo` (insignia «Demo» en el panel) y sus SKU empiezan por `DEMO-`. Las fotos son de Unsplash (licencia libre) y se cargan desde su CDN.

Para quitarlos cuando cargues tu catálogo real:

```bash
npm run seed -w @tienda/api -- --remove-demo
```

Los productos demo que ya tengan pedidos se archivan en lugar de borrarse, para conservar el historial.

## Pagos

Cada pasarela aparece en el checkout **solo si sus credenciales están completas** en `apps/api/.env`. No hay pagos simulados ni se guardan datos de tarjetas: el cliente paga en la página de la pasarela y la tienda confirma el pedido con la notificación firmada que esta envía.

| Pasarela | Variables | URL de notificación a registrar |
| --- | --- | --- |
| Wompi | `WOMPI_PUBLIC_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET` | `{API_PUBLIC_URL}/payments/webhooks/wompi` |
| Mercado Pago | `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | `{API_PUBLIC_URL}/payments/webhooks/mercadopago` |
| PayU | `PAYU_MERCHANT_ID`, `PAYU_ACCOUNT_ID`, `PAYU_API_KEY`, `PAYU_ENV` | `{API_PUBLIC_URL}/payments/webhooks/payu` (página de confirmación) |
| Contra entrega | `PAYMENT_COD_ENABLED`, `PAYMENT_COD_MAX_TOTAL` | — |

Cómo funciona:

- El total siempre se calcula en el servidor (precios, cupón y envío).
- Al crear el pedido se reserva el inventario. Si el pago en línea no llega en `ORDER_PAYMENT_TTL_MINUTES` (60 por defecto), el pedido se cancela y las unidades vuelven al stock.
- Cada notificación se valida con su firma (SHA-256 en Wompi, HMAC `x-signature` en Mercado Pago, MD5 en PayU) y con el monto. Una notificación inválida no cambia nada.
- En producción (`NODE_ENV=production`) la API se niega a arrancar con llaves de prueba de Wompi o credenciales incompletas.

El panel (Resumen → Pasarelas de pago) muestra cuáles están configuradas.

## Pruebas

```bash
npm test                 # unitarias + e2e de la API (usa la base tienda_test)
npm run lint             # web
npm run build            # API y web
```

Las pruebas e2e cubren cuentas (registro, rotación de sesión, bloqueo, recuperación), catálogo, carrito, pedidos con stock y cupones, firmas y montos de las tres pasarelas, vencimiento de pedidos y permisos del panel. Usan credenciales de pasarela ficticias; nunca llaman a las pasarelas reales.

## Producción

Imágenes Docker (desde la raíz):

```bash
docker build -f apps/api/Dockerfile -t tienda-api .
docker build -f apps/api/Dockerfile --target tools -t tienda-api-tools .   # migraciones y scripts
docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://api.mitienda.co \
  --build-arg NEXT_PUBLIC_SITE_URL=https://mitienda.co -t tienda-web .
```

Lista mínima antes de publicar:

1. `NODE_ENV=production`, un `JWT_ACCESS_SECRET` aleatorio de 48 bytes y `WEB_ORIGIN`/`API_PUBLIC_URL` con HTTPS.
2. `MAIL_DRIVER=smtp` con `SMTP_URL` de tu proveedor de correo.
3. Credenciales de producción de las pasarelas y sus URL de notificación registradas.
4. Volumen persistente para `STORAGE_LOCAL_DIR` (fotos subidas) o una CDN en `MEDIA_PUBLIC_URL` + `NEXT_PUBLIC_MEDIA_HOST`.
5. Ejecutar `prisma migrate deploy` con la imagen `tools` antes de cada versión.
6. Reemplazar los textos legales (`/legal/*`), los datos de contacto (`NEXT_PUBLIC_*`) y retirar los productos demo.

## Estructura

```
apps/api/src
  auth/        registro, sesión (JWT de 15 min + refresh rotativo en cookie httpOnly), roles
  catalog/     productos, filtros, búsqueda con sinónimos, reseñas
  orders/      cotización del carrito, pedidos, estados, vencimiento
  payments/    adaptadores Wompi, Mercado Pago, PayU y contra entrega + webhooks
  account/     perfil, direcciones, favoritos
  admin/       panel: estadísticas, productos, inventario, pedidos, usuarios, cupones
  scripts/     seed, catálogo demo y create-admin
apps/web/src
  app/(shop)/  tienda pública, cuenta, checkout, ayuda y páginas legales
  app/admin/   panel de administración
  components/  diseño, catálogo, producto, carrito y panel
```
