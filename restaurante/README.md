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
| 1. Base del proyecto y diseño | ✅ |
| 2. Modelo de datos, API base y panel | ✅ |
| 3. Menú digital | ✅ |
| 4. Reservas y lista de espera | ✅ |
| 6. Eventos, eventos privados y tarjetas de regalo | ✅ |
| 5. Pedidos a domicilio y para recoger | ✅ |
| 7. Contenido de marca | ✅ |
| 8. Cuenta del cliente | ✅ |
| 9. SEO, rendimiento y accesibilidad | ✅ |
| 10. Pruebas finales, documentación y despliegue | ✅ |

## Puesta en marcha (desarrollo)

Requisitos: Node 22 y Docker (o un PostgreSQL 16 propio). Los puertos son distintos a los de la tienda para poder correr las dos a la vez.

```bash
cd restaurante
npm install
docker compose up -d                          # PostgreSQL en el puerto 5433 (bases restaurante y restaurante_test) + Mailpit (8026)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
npm run db:migrate                            # crea las tablas
npm run seed -w @restaurante/api              # contenido de demostración bilingüe
npm run create-admin -w @restaurante/api -- admin@tu-dominio.co 'ClaveSegura123' Nombre Apellido
npm run dev:api                               # http://localhost:4001/health
npm run dev:web                               # http://localhost:3001
```

Panel de administración: http://localhost:3001/admin (con la cuenta creada por `create-admin`).

### Verla en un computador con Windows, sin instalar nada más

[`instalador-windows`](instalador-windows) arma `Instalar-Casa-Lena.exe`: trae su propio Node, PostgreSQL y la página ya compilada. Se instala en `%LOCALAPPDATA%\CasaLena`, no pide administrador, crea el acceso directo «Casa Leña» en el escritorio y abre http://localhost:3001 con el contenido de demostración. Panel: `admin@casalena.example.co` / `CasaLena2026`.

- Escucha solo en el propio computador, no envía correos (quedan en `datos\registros\api.log`) y las fotos de demostración necesitan internet.
- Reinstalar encima actualiza el programa y conserva la carpeta `datos`. Se quita desde «Aplicaciones» de Windows.
- El flujo «Instalador de Windows» de GitHub Actions lo arma y lo prueba en Windows. El archivo queda en un borrador de Releases. No está firmado: Windows avisa al abrirlo.
- Es para ver la demostración, no para producción: para eso está la [guía de despliegue](../docs/restaurante/despliegue.md).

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

El tema sale del **tipo de restaurante** elegido en el panel (`/admin/configuracion`); `NEXT_PUBLIC_RESTAURANT_THEME` solo se usa si la API no responde. Además del color, cada tema define en `src/lib/themes.ts` qué botón va primero (Reservar u Ordenar) y el orden de las secciones del inicio (ver «Contenido de marca»). Contraste comprobado en los cuatro: texto ≥ 4.5:1 sobre su fondo.

Componentes de la base:

- **Header**: franja superior con «Abierto ahora», dirección, teléfono e idioma; menú principal; botones Reservar y Ordenar; menú móvil.
- **Barra móvil fija** con Reservar, Ordenar y Llamar (lo que más convierte en celular).
- **Botón flotante de WhatsApp** con mensaje inicial en el idioma de la página.
- **Footer** con dirección, horario agrupado, contacto, enlaces, datos legales y medios de pago.
- **Estado «Abierto ahora»**: se calcula con la hora de Bogotá (UTC−5), soporta horarios después de medianoche.
- Utilidades: `btn-primary`, `btn-outline`, `btn-accent`, `btn-ghost`, `btn-on-image`, `field`, `label`, `card`, `tag`, `eyebrow`, `h-display`, `container-x`, `section-y`, y la etiqueta de plato `DishTag` (vegetariano, vegano, sin gluten, picante, nuevo, más pedido, agotado).

## Datos y API (tarea 2)

**Modelo de datos** (`apps/api/prisma/schema.prisma`), completo para todas las tareas: usuarios y sesiones (iguales a la tienda), configuración del restaurante (fila única), sedes con horario semanal de varios turnos y fechas especiales (festivos, cierres), menú (categorías, platos con etiquetas, alérgenos, horarios del día, disponibilidad por sede, «agotado hoy», modificadores), menú de degustación, zonas del salón, reservas, lista de espera, zonas de domicilio, pedidos con historial, eventos e inscripciones, eventos privados, equipo, reseñas con moderación, galería, cupones, tarjetas de regalo, boletín y mensajes.

Convenciones: precios en COP como enteros; textos traducibles con el campo en español y su par `…En` (si falta, se muestra el español); horas `HH:MM` de Bogotá (un cierre menor que la apertura termina después de medianoche); `isDemo` en todo el contenido de demostración.

**API**

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `POST /auth/register · login · refresh · logout · forgot-password · reset-password · change-password`, `GET /auth/me` | Público / sesión | Igual que la tienda: JWT de 15 min + refresh rotativo en cookie httpOnly `casalena_rt`, bloqueo tras 5 intentos. Correos en el idioma del cliente. |
| `GET /site?lang=es\|en` | Público | Nombre, eslogan, tema, contacto, redes, módulos activos y sedes con horario y festivos, ya traducidos. Lo usa el sitio. |
| `GET /admin/summary` | Admin | Resumen del día (hora de Bogotá): reservas, lista de espera, pedidos, ventas, ticket promedio, pedidos en curso, ventas de 7 días, pendientes, próximos eventos y platos agotados. |
| `GET · PUT /admin/settings` | Admin | Configuración del restaurante. |
| `POST /admin/uploads?kind=logo` | Admin | Sube una imagen (JPG, PNG, WebP o AVIF, máx. 5 MB, se valida el contenido real); se sirve en `/media`. |
| `GET · POST /admin/locations`, `GET · PATCH · DELETE /admin/locations/:id` | Admin | Sedes. Siempre hay una sola principal; una sede con reservas o pedidos no se borra, se desactiva. |
| `PUT /admin/locations/:id/hours` | Admin | Reemplaza el horario semanal (valida formato y cruces de turnos). |
| `POST /admin/locations/:id/special-days`, `DELETE /admin/special-days/:id` | Admin | Festivos, cierres u horarios especiales por fecha. |
| `GET · PATCH /admin/users` | Admin | Buscar usuarios, dar o quitar rol de administrador, suspender (cierra sus sesiones). |

**Contenido de demostración** (`npm run seed -w @restaurante/api`, idempotente): Casa Leña con sedes en Chapinero (Bogotá, principal) y El Poblado (Medellín, con cierre entre almuerzo y cena), festivos de fin de año, 60 platos en 10 categorías en español e inglés con fotos, etiquetas, alérgenos y modificadores, degustación de 7 tiempos con maridaje, 4 eventos, 3 personas del equipo, 25 reseñas (3 por moderar), 12 fotos de galería, cupones `BIENVENIDA10` y `RECOGEENTIENDA`, y la operación de ejemplo del día (reservas, lista de espera y pedidos de hoy y de la última semana) para que el resumen del panel tenga datos. Cada seed regenera la operación del día. `npm run seed -w @restaurante/api -- --remove-demo` borra todo lo demo y conserva lo real.

## Reservas (tarea 4)

**Sitio:** `/reservas` (`/en/reservations`) es un formulario por pasos que pide una o dos cosas por pantalla: 1) sede, personas y día (los cerrados y festivos aparecen tachados), 2) zona y hora con la disponibilidad real agrupada en mañana, tarde y noche, 3) datos (nombre, celular, correo, ocasión, notas y política de datos) y 4) confirmación con código, «Agregar al calendario» (Google o archivo `.ics`), WhatsApp y cómo llegar. Las horas sin cupo se ven tachadas y al tocarlas se ofrece la **lista de espera** para esa hora. `?sede=medellin` abre el formulario con esa sede. `/reservas/gestionar?c=…&t=…` (el enlace del correo) muestra la reserva y permite cambiarla o cancelarla sin cuenta.

**Motor de disponibilidad** (`apps/api/src/reservations/availability.ts`, con pruebas unitarias): franjas cada 30 minutos desde la apertura hasta una hora antes del cierre (también después de medianoche); una fecha especial reemplaza el horario semanal. Cada zona del salón recibe como máximo su capacidad de personas a la vez y un grupo no puede pasar el máximo de la zona. Una reserva ocupa su zona 90 minutos (hasta 2 personas), 120 (hasta 6) o 150 (más de 6), así que también cuenta para las franjas siguientes. En línea: mínimo 60 minutos de anticipación, hasta 60 días adelante y grupos de hasta 12 (más grandes, por WhatsApp). Al reservar se toma un candado de PostgreSQL por sede y fecha, para que dos personas no se queden con el último cupo.

**Correos** en el idioma del cliente: confirmación con enlace para cambiar o cancelar, cambio, cancelación (también cuando cancela el restaurante), recordatorio unas 24 horas antes (la API lo revisa cada 15 minutos y lo envía una sola vez), ingreso a la lista de espera y «se liberó una mesa». El enlace lleva un token secreto que se guarda como SHA-256; si el panel mueve la reserva y avisa, el correo trae un enlace nuevo y el anterior deja de servir.

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /reservations/options?lang=` | Público | Sedes activas con zonas, horario, festivos y reglas (anticipación, días, grupo máximo). |
| `GET /reservations/availability?location=&date=&party=&lang=` | Público | Franjas del día con las zonas que tienen cupo para ese grupo. |
| `POST /reservations` | Público (sesión opcional) | Crea la reserva confirmada. Con sesión queda en la cuenta del cliente. Responde 409 si la hora se acaba de llenar. |
| `POST /reservations/waitlist` | Público | Lista de espera para una hora; responde la posición del día. |
| `POST /reservations/manage`, `PATCH /reservations/manage`, `POST /reservations/manage/cancel` | Código + token | Ver, cambiar (vuelve a revisar el cupo) o cancelar desde el enlace del correo. |
| `GET /me/reservations`, `PATCH /me/reservations/:code`, `POST /me/reservations/:code/cancel` | Sesión | Reservas del cliente: ver, cambiar y cancelar sin el enlace del correo (el correo del cambio trae un enlace nuevo). |
| `GET /admin/reservations/day?date=&location=` | Admin | Agenda del día, totales, ocupación por franja y zona, y lista de espera con «hay cupo» cuando una cancelación libera lugar. |
| `GET /admin/reservations/month?month=&location=`, `GET /admin/reservations/search?q=` | Admin | Calendario del mes y búsqueda por nombre, código, celular o correo. |
| `POST /admin/reservations`, `PATCH /admin/reservations/:id` | Admin | Reservas por teléfono o en la puerta (con `force` aunque esté lleno), mover, cambiar estado (confirmar, sentar, terminar, no llegó, cancelar) y avisar al cliente. |
| `POST /admin/waitlist`, `PATCH /admin/waitlist/:id` | Admin | Agregar a la lista de espera y cambiar su estado; «Avisado» envía el correo de mesa disponible. |
| `POST /admin/locations/:id/areas`, `PATCH · DELETE /admin/areas/:id` | Admin | Zonas del salón con capacidad y grupo máximo. Una zona con reservas próximas no se borra. |

**Panel** `/admin/reservas`: selector de sede y fecha, buscador, totales del día, agenda con llamada y WhatsApp a un toque y botones de estado, mover o cancelar (con o sin correo), ocupación por franja y zona, calendario del mes con la carga de cada día, lista de espera con «Hay cupo», y formularios para reservas por teléfono y para la lista de espera. Se actualiza solo cada minuto. Las zonas del salón se editan en cada sede (`/admin/sedes/…`).

## Pedidos a domicilio y para recoger (tarea 5)

**Sitio** (ES · EN)

- `/pedidos` · `/en/order`: domicilio o recoger, sede, carta con opciones por plato y el pedido siempre a la vista. `?plato=<slug>` abre ese plato (lo usa el botón Ordenar de su ficha) y `?sede=<slug>` elige la sede. El carrito vive en el navegador (`localStorage`), sin cuenta.
- `/pedidos/pagar` · `/en/order/checkout`: barrio y dirección, lo antes posible o programado, datos, propina voluntaria (sin preseleccionar), cupón, tarjeta de regalo y medio de pago. También arma el resumen para enviarlo por WhatsApp; ese camino no crea un pedido en el panel.
- `/pedidos/seguimiento?pedido=&token=` · `/en/order/tracking`: enlace privado que llega por correo. Muestra el avance, permite reintentar el pago o cambiar de medio, y cancelar antes de que la cocina empiece.

**Reglas**

- **Los valores los calcula siempre la API** (`src/orders/pricing.ts`). Al confirmar, el sitio envía el total que vio el cliente; si algo cambió, responde 409 y se vuelve a mostrar antes de cobrar. Una llave de idempotencia evita pedidos dobles.
- **Horarios:** solo se puede pedir para horas en que la sede está abierta (incluye festivos y cierres) y cada plato, para el horario en que se sirve.
- **Pago:** en línea, el pedido entra a la cocina cuando la pasarela confirma con una notificación firmada; si no se paga en `PAYMENT_HOLD_MINUTES`, se cancela solo y devuelve el cupón y el saldo de la tarjeta. Contra entrega va hasta `PAYMENT_COD_MAX_TOTAL` (300.000 por defecto) y se apaga con `PAYMENT_COD_ENABLED=false`.
- **Pago tardío:** si llega cuando el pedido ya se canceló, aparece en «Pagos por resolver» para reactivarlo o devolver el dinero.
- **Reembolsos:** se hacen en el panel de la pasarela y aquí se registran. La página no mueve dinero de vuelta.

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /orders/options`, `GET /orders/slots?location=&type=&zoneId=` | Público | Sedes, zonas y medios de pago · horas disponibles. |
| `POST /orders/quote` | Público | Cotiza y explica lo que impide pedir (mínimo, horario, agotado, cupón…). |
| `POST /orders` | Público (sesión opcional) | Crea el pedido; responde número, token y acción de pago. |
| `GET /orders/:number?token=`, `POST /orders/:number/pay · cancel?token=` | Número + token | Seguimiento, reintento de pago y cancelación. |
| `GET /me/orders`, `GET /me/orders/:number/reorder` | Sesión | Pedidos del cliente y «volver a pedir» (ver la tarea 8). |
| `GET /admin/orders/board`, `GET /admin/orders`, `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status` | Admin | Tablero, historial, detalle y cambio de estado. |
| `POST /admin/locations/:id/delivery-zones`, `PUT · DELETE /admin/delivery-zones/:id` | Admin | Zonas de domicilio. |
| `GET · POST /admin/coupons`, `PUT · DELETE /admin/coupons/:id` | Admin | Cupones: porcentaje, valor fijo o domicilio gratis. Uno usado se desactiva, no se borra. |

**Panel:** `/admin/pedidos` (columnas por estado, programados, pagos por resolver, aviso sonoro opcional, historial con búsqueda; se consulta cada 8 segundos) y `/admin/cupones`.

**Correos** (`apps/api/src/mail/order-templates.ts`): pedido recibido, listo o en camino, cancelado, y aviso interno al restaurante.

## Eventos, eventos privados y tarjetas de regalo (tarea 6)

**Sitio**

- `/eventos` (`/en/events`): agenda con filtro por mes, evento destacado, cupos que quedan («¡Quedan 3 cupos!», «Agotado») y llamados a eventos privados y tarjetas de regalo.
- `/eventos/<enlace>`: ficha con foto, fecha, sede, valor y cupos, «Agregar a mi calendario» y datos estructurados `Event` para Google. El formulario de inscripción pide nombre, correo, celular y cupos (máximo 10). Si el evento es gratis queda confirmado al instante; si tiene valor se paga en línea (Wompi, Mercado Pago o PayU) o se aparta el cupo para **pagar en el restaurante** (hasta un tope). Sin pasarelas ni pago en el restaurante, ofrece WhatsApp.
- `/eventos/inscripcion?codigo=…&token=…`: a donde vuelve la pasarela y el enlace del correo. Muestra el estado (se actualiza solo mientras el pago está pendiente) y permite cancelar las inscripciones gratis o con pago en el restaurante.
- `/eventos-privados` (`/en/private-events`): qué ofrecemos y formulario de cotización (tipo, fecha con 2 días de anticipación, invitados desde 8, sede, presupuesto y mensaje). Le llega un correo al cliente y otro al correo del restaurante.
- `/tarjetas-regalo` (`/en/gift-cards`): montos sugeridos u otro monto ($ 30.000 a $ 2.000.000), dedicatoria, correo de quien recibe (opcional) y fecha de envío programada, con vista previa en vivo de la tarjeta; pago en línea. Abajo, **consulta de saldo** con el código (`CL-XXXX-XXXX-XXXX`). La demo trae la tarjeta `CL-CASA-LENA-2027`.
- `/tarjetas-regalo/resultado`: estado de la compra al volver de la pasarela.

**Reglas**

- **Cupos sin sobreventa:** al inscribir se bloquea la fila del evento (`SELECT … FOR UPDATE`), así que dos personas no se quedan con el último cupo. Un pago en línea aparta los cupos 30 minutos (`PAYMENT_HOLD_MINUTES`); si no se confirma, se liberan solos.
- **Pagos:** los adaptadores de la tienda (Wompi, Mercado Pago, PayU) viven ahora en `apps/api/src/payments` y cobran un `Charge` genérico. Cada módulo registra el prefijo de sus referencias (`EV-` eventos, `GC-` tarjetas, `PD-` pedidos) y `POST /payments/webhooks/:pasarela` valida la firma y el monto antes de entregar la notificación. Ninguna pasarela simula pagos: sin credenciales no se ofrece.
- **Enlaces privados sin cuenta:** el token de inscripciones y compras es un HMAC del código con `JWT_ACCESS_SECRET`; no se guarda y se puede volver a generar para los correos.
- **Tarjetas de regalo:** vigencia de un año desde la activación (la SIC exige mínimo un año, Circular Única numeral 2.18.3.2), se usan en varias visitas hasta agotar el saldo, el código tiene ≈60 bits y la consulta de saldo está limitada a 8 por minuto. Los envíos programados se revisan cada 10 minutos. Los pedidos descuentan el saldo en la misma transacción (`redeemIn`).
- Si en la configuración se apagan los eventos o las tarjetas de regalo, sus páginas y rutas responden 404.

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /events?lang=`, `GET /events/:slug?lang=` | Público | Agenda (eventos publicados o cancelados que no han terminado) y ficha con cupos y medios de pago. |
| `POST /events/:slug/registrations` | Público (sesión opcional) | Inscribe; responde el código, el token y la acción de pago (redirigir, formulario de PayU o nada). 409 si no hay cupo. |
| `GET /event-registrations/:code?token=&tx=`, `POST /event-registrations/:code/cancel?token=` | Código + token | Estado (consulta la pasarela con el id de la transacción al volver) y cancelación. |
| `POST /private-events` | Público | Solicitud de evento privado. |
| `GET /gift-cards/options`, `POST /gift-cards`, `GET /gift-cards/purchases/:id?token=`, `GET /gift-cards/balance?code=` | Público | Montos y pasarelas, compra, estado de la compra y saldo. |
| `POST /payments/webhooks/wompi · mercadopago · payu` | Pasarelas | Notificaciones firmadas. |
| `GET · POST /admin/events`, `GET · PUT · DELETE /admin/events/:id`, `PATCH /admin/event-registrations/:id` | Admin | Eventos e inscripciones: marcar pagado, confirmar o cancelar (con correo). Cancelar un evento avisa a todos los inscritos; un evento con inscripciones no se borra. |
| `GET /admin/private-events`, `PATCH /admin/private-events/:id` | Admin | Solicitudes con estado y notas internas. |
| `GET · POST /admin/gift-cards`, `GET /admin/gift-cards/:id`, `POST /admin/gift-cards/:id/redeem · cancel · resend` | Admin | Tarjetas, venta en el restaurante (activa al instante), consumos, anulación y reenvío. |

**Panel:** `/admin/eventos` (próximos, pasados y todos, con cupos y recaudo), `/admin/eventos/<id>` (edición bilingüe, foto, fecha, cupos, valor, sede y estado; inscripciones con acciones y descarga en CSV), `/admin/eventos-privados` (solicitudes por estado, WhatsApp a un toque y notas) y `/admin/tarjetas-regalo` (indicadores, búsqueda, venta en el restaurante y detalle con consumos y movimientos).

**Correos** en el idioma del cliente (`apps/api/src/mail/event-templates.ts`): inscripción confirmada, inscripción cancelada, evento cancelado (con aviso de reembolso si pagó), solicitud de evento privado recibida y aviso interno, tarjeta de regalo para quien la recibe y comprobante para quien la compra.

## Cuenta del cliente (tarea 8)

**Sitio** (ES · EN)

- `/ingresar` · `/en/sign-in`, `/registro` · `/en/sign-up`, `/recuperar` · `/en/forgot-password` y `/restablecer` · `/en/reset-password`. `?next=` vuelve a la página de donde venía la persona (solo rutas del sitio).
- `/cuenta` · `/en/account`: resumen con la próxima reserva y el último pedido, y secciones `mis-reservas` (cambiar o cancelar), `mis-pedidos` (seguimiento y «Volver a pedir»), `direcciones`, `favoritos` y `mis-datos` (nombre, celular, idioma de los correos, novedades y contraseña). No se indexan.
- **Favoritos:** el marcador de la carta y de la ficha del plato. Sin sesión lleva a ingresar y guarda el plato al volver.
- **Más rápido al pedir y reservar:** con la sesión abierta, los formularios de pago y de reserva ya traen los datos; en el pago se elige una dirección guardada o se guarda la nueva.

**Reglas**

- **Volver a pedir** arma el carrito con la carta y los precios de hoy: busca las opciones por nombre, completa las obligatorias que cambiaron y avisa qué platos no están disponibles. No crea el pedido: se revisa y se paga como cualquier otro.
- Solo aparecen las reservas y pedidos hechos **con la sesión abierta**. Los hechos como invitado no se unen por correo, porque el correo de la cuenta no se verifica.
- Hasta 10 direcciones por cliente y siempre una predeterminada.
- El access token vive en memoria. `restaurante_sesion` en `localStorage` solo marca que hay sesión, para no consultar la API en cada visita anónima.

| Ruta (todas con sesión) | Qué hace |
| --- | --- |
| `PATCH /me` | Datos de la cuenta. El correo no se cambia en línea. |
| `GET · POST /me/addresses`, `PUT · DELETE /me/addresses/:id` | Direcciones. |
| `GET /me/favorites?lang=`, `GET /me/favorites/slugs`, `PUT · DELETE /me/favorites/:slug` | Platos favoritos que siguen en la carta. |

## SEO, rendimiento y accesibilidad (tarea 9)

**SEO**

- **Metadatos:** toda página que se indexa usa `pageMetadata` (`apps/web/src/lib/seo.ts`): título, descripción, enlace canónico, `hreflang` (con `x-default`) y vista previa al compartir. Sin foto propia se usa `SHARE_IMAGE` (`src/lib/images.ts`). Van siempre en el `<head>` del primer envío (`htmlLimitedBots`).
- **Datos estructurados:** `Restaurant` en el inicio (sede principal) y en `/sedes` (todas), con dirección, coordenadas, horario, festivos, tipos de cocina, rango de precios calculado de la carta y enlace de reservas; `WebSite` en el inicio; `Menu` y `MenuItem` en la carta; `Event`, `FAQPage` y `BreadcrumbList` en sus páginas. No se marca la calificación promedio porque Google no admite reseñas que un negocio publica sobre sí mismo. Se revisan con la [prueba de resultados enriquecidos](https://search.google.com/test/rich-results).
- **Tipos de cocina:** se escriben en `/admin/configuracion`, separados por comas.
- **Sitemap** (`/sitemap.xml`): páginas, platos y eventos publicados en los dos idiomas; omite los módulos apagados y se actualiza solo.
- **Al publicar:** `NEXT_PUBLIC_SITE_URL` debe ser el dominio real al construir la imagen (canónicos, sitemap y vista previa salen de ahí); luego se envía el sitemap en Google Search Console.

**Rendimiento**

- Fotos en AVIF o WebP, guardadas un mes; la principal de cada página se pide con prioridad alta.
- Fraunces sin el eje `SOFT`, que no se usaba: 67 KB en lugar de 120.
- Las letras están en `apps/web/src/fonts` (licencia OFL): compilar no depende de que Google Fonts responda.
- Los textos que solo usa el servidor no viajan al navegador (`src/i18n/client.ts`). TypeScript avisa si un componente de cliente necesita uno.

**Accesibilidad**

- Contraste AA en los cuatro temas. `highlight` es para texto sobre franjas oscuras; sobre fondo claro se usa `primary`.
- Las tarjetas que son un enlace completo usan `card-link`, que dibuja el foco del teclado en toda la tarjeta.
- El menú móvil retiene el foco mientras está abierto y lo devuelve al botón al cerrarlo.
- Un plato agotado se distingue por la foto apagada y la etiqueta, sin bajar el contraste del texto.

## Panel `/admin`

Solo cuentas con rol ADMIN (la API también lo exige). El panel tiene su propia raíz, en español y con la paleta Casa Leña.

- **Ingresar, recuperar y restablecer contraseña** (`/admin/ingresar`, `/admin/recuperar`, `/admin/restablecer`).
- **Resumen del día**: indicadores, próximas reservas, pedidos en curso, ventas de 7 días, eventos y agotados.
- **Configuración**: tipo de restaurante (cambia el tema del sitio), nombre, logo, eslogan y descripción bilingües, contacto, redes, enlace de reseñas de Google, módulos activos, propina sugerida y datos legales.
- **Reservas**: agenda del día, ocupación, calendario y lista de espera (ver «Reservas»).
- **Sedes y horarios**: datos de cada sede, horario con varios turnos por día, festivos y cierres, y zonas del salón para las reservas, y zonas de domicilio (barrios, costo, mínimo, valor desde el que es gratis y tiempo).
- **Usuarios**.
- **Menú** (tarea 3, ver abajo).
- **Eventos** y **Tarjetas de regalo** (ver la tarea 6).
- **Pedidos** y **Cupones** (ver la tarea 5).
- **Reseñas, galería, equipo, mensajes y boletín** (tarea 7, ver «Contenido de marca»).

El sitio lee la configuración de la API (`src/lib/site-server.ts`) y la guarda un minuto (ISR): los cambios del panel aparecen en máximo un minuto. Si la API no responde, usa los datos de demostración para no caerse.

## Menú digital (tarea 3)

**Sitio**

| Página | Ruta (ES · EN) | Qué tiene |
| --- | --- | --- |
| Carta | `/menu` · `/en/menu` | Plato del mes, «Los más pedidos» (corazón en la carta), carta por categorías con barra fija que sigue el scroll, búsqueda sin tildes, horario (todo el día, café, almuerzo, cena; un punto verde marca el actual), filtros por dieta y «sin alérgenos», selector de sede con su precio y disponibilidad, menú de degustación con maridaje. `?sede=` y `?horario=` se guardan en la URL para compartir la carta filtrada. Datos estructurados `Menu` → `MenuSection` → `MenuItem`. |
| Plato | `/plato/:slug` · `/en/dish/:slug` | Página propia por plato (SEO): foto, precio (o «desde» si cambia por sede), etiquetas, horario, sedes, alérgenos, calorías, opciones con su valor extra, botones Ordenar y Reservar, y platos relacionados. Datos estructurados `MenuItem` con `offers` y `suitableForDiet`. Está en el sitemap con `hreflang`. |
| Menú QR | `/menu/mesa?sede=chapinero&mesa=12` · `/en/menu/table…` | Lo que imprime la mesa: abre en el horario actual, solo con lo que se vende en esa sede. No se indexa. |

La carta se regenera cada minuto (ISR); si la API no responde, la página muestra un aviso con WhatsApp y teléfono en lugar de caerse. Los horarios de la carta (hora de Bogotá) están en `apps/api/src/menu/services.ts`: café 5:00–11:30, almuerzo 11:30–17:00 y cena 17:00–5:00. Una categoría o plato sin horario se sirve todo el día; un plato sin horario hereda el de su categoría.

**API**

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /menu?lang=` | Público | Carta completa traducida: categorías activas con sus platos, más pedidos, plato del mes, degustación, sedes y horario actual. |
| `GET /menu/dishes/:slug?lang=` · `GET /menu/slugs` | Público | Ficha del plato con opciones, sedes y relacionados · slugs para el sitemap. |
| `GET · POST /admin/menu/categories`, `PATCH · DELETE /admin/menu/categories/:id`, `PUT /admin/menu/categories/order` | Admin | Categorías. Solo se borra una categoría vacía. |
| `GET · POST /admin/menu/dishes`, `GET · PUT · DELETE /admin/menu/dishes/:id` | Admin | Platos con opciones (mínimo, máximo y por defecto validados) y sedes con precio propio. Un plato vegano no puede declarar lácteos, huevo, pescado ni mariscos. |
| `PATCH /admin/menu/dishes/:id/status` | Admin | Visible, plato del mes (solo uno a la vez) y «agotado hoy» (vence a las 5:00 del día siguiente). |
| `GET · POST /admin/menu/tasting`, `PUT · DELETE /admin/menu/tasting/:id` | Admin | Menús de degustación y sus tiempos. |

Editar un plato, categoría o degustación de demostración la vuelve real (deja de borrarse con `--remove-demo`).

**Panel** (`/admin/menu`): lista de platos por categoría con búsqueda y botones rápidos (agotado hoy, ocultar, plato del mes); ficha del plato con foto (subida o URL), textos en los dos idiomas, etiquetas, alérgenos, horario, sedes y grupos de opciones con plantillas; categorías con orden; degustación; y **códigos QR** por mesa (sede, rango de mesas, idioma) para imprimir o descargar en SVG.

## Contenido de marca (tarea 7)

**Sitio**

| Página | Qué tiene |
| --- | --- |
| Inicio (`/`) | Hero con Reservar/Ordenar, «Abierto ahora» y calificación; franja con dirección, horario de hoy y contacto; momentos del día; plato del mes; más pedidos; vistazo al menú; menú de degustación; reseñas destacadas; próximos eventos; galería; historia y equipo; «pide directo»; boletín; sede con mapa. **El orden y las secciones salen del tema** (`THEME_CONFIG.homeSections` en `src/lib/themes.ts`) y las que no tienen datos no se pintan. |
| Nosotros (`/nosotros`, `/en/about`) | Historia, valores, equipo (del panel), proveedores locales, prensa y premios. |
| Galería (`/galeria`) | Filtros por categoría y visor a pantalla completa (`<dialog>` nativo, teclado y deslizar). |
| Reseñas (`/resenas`) | Promedio, reparto por estrellas con filtro, paginación (`?estrellas=5&pagina=2`), respuestas del restaurante, enlace a Google y formulario que entra **por moderar**. |
| Sedes (`/sedes`) | Cada sede con horario de la semana (resalta hoy), fechas especiales, cómo llegar, parqueadero y mapa. |
| Contacto (`/contacto`) | WhatsApp, teléfono, correo y dirección; formulario con asunto (`?asunto=eventos` lo preselecciona) y mapa. |
| Preguntas frecuentes | Acordeón sin JavaScript y datos estructurados `FAQPage`. |
| Legales | Términos, privacidad y Habeas Data (Ley 1581 de 2012) con razón social, NIT, dirección y correo del panel. Son **texto modelo**: mientras el sitio sea demo se avisa que un abogado debe revisarlos. |
| Pie de página | Suscripción al boletín. |

Mapas con **OpenStreetMap** embebido (sin llave de API; `frame-src` en la CSP). Formularios con casilla obligatoria de tratamiento de datos, campo trampa contra bots (la API responde «OK» y no guarda nada), límite de envíos por minuto y validación de origen.

**API**

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /content/home?lang=` | Público | Plato del mes, más pedidos, vistazo al menú, degustación, reseñas destacadas con promedio, próximos eventos, galería y equipo, traducidos. |
| `GET /content/team · gallery?lang=` | Público | Equipo y galería activos. |
| `GET /content/reviews?page=&rating=` | Público | Reseñas aprobadas (12 por página) con promedio y reparto. |
| `POST /content/reviews · contact · newsletter` | Público | Reseña (queda por moderar), mensaje de contacto (avisa por correo al restaurante) y suscripción (idempotente, correo de bienvenida). |
| `GET /admin/reviews?status=`, `PATCH · DELETE /admin/reviews/:id` | Admin | Moderar: aprobar, rechazar, destacar en el inicio y responder. |
| `GET · POST /admin/gallery`, `PUT /admin/gallery/order`, `PATCH · DELETE /admin/gallery/:id` | Admin | Galería con orden y visibilidad. |
| `GET · POST /admin/team`, `PUT /admin/team/order`, `PATCH · DELETE /admin/team/:id` | Admin | Equipo. |
| `GET /admin/messages?filter=`, `PATCH · DELETE /admin/messages/:id` | Admin | Mensajes de contacto (por atender / atendidos). |
| `GET /admin/newsletter`, `GET /admin/newsletter.csv`, `DELETE /admin/newsletter/:id` | Admin | Suscriptores y exportación CSV. |

**Panel:** Reseñas, Galería (subir fotos, texto alternativo bilingüe, orden), Equipo, y Mensajes y boletín (exportar CSV).

## Idiomas (ES / EN)

- Español sin prefijo (`/reservas`) e inglés con `/en` y rutas traducidas (`/en/reservations`). Las páginas viven una sola vez en `app/[lang]/…` con nombres en español; `src/middleware.ts` traduce la URL.
- `/es/...` redirige a la versión sin prefijo y `/en/reservas` a `/en/reservations`, para que cada página tenga una sola URL.
- El botón ES/EN abre la misma página en el otro idioma y guarda la elección en la cookie `NEXT_LOCALE`.
- Textos fijos en `src/i18n/dictionaries/es.json` y `en.json` (una prueba verifica que tengan las mismas claves). En servidor: `resolveLocale(params)`; en cliente: `useI18n()` → `{ lang, t, href }`.
- Cada página declara `canonical` y `hreflang` con `alternates(rutaInterna, lang)`.

**Al crear una sección nueva:** agrega su carpeta en `app/[lang]/`, su segmento en inglés en `src/i18n/routes.ts` (`SEGMENTS_EN`), sus textos en los dos diccionarios y quítala de `UPCOMING_SECTIONS` en `src/lib/site.ts`.

## Pruebas

```bash
npm test          # web (rutas, diccionarios, horario) + API (unitarias y e2e; usa la base restaurante_test, migrada con
                  # DATABASE_URL=…/restaurante_test npm run prisma:deploy -w @restaurante/api)
npm run lint      # web
npm run build     # API y web
npm run test:navegador   # reservas, pedidos y los cuatro temas en Chromium
```

**Pruebas de navegador** (`apps/web/e2e`, Playwright). Compilan y levantan la API (puerto 4101) y el sitio (3101) con su propia base, `restaurante_navegador_test`, que se **borra y se vuelve a llenar** en cada corrida. Solo aceptan bases cuyo nombre termine en `_test`; `E2E_DATABASE_URL` cambia la conexión. La primera vez instala el navegador con `npx playwright install chromium`. Cierra `dev:web` antes: comparten la carpeta `.next`.

- **Reservas:** reservar, verla en el panel, cambiarla y cancelarla desde el enlace del correo; lista de espera; en inglés.
- **Pedidos:** domicilio contra entrega hasta entregarlo desde el panel, recoger con cupón, pago en línea y cancelación. La página de Wompi se simula y su notificación va firmada como la real; no se mueve dinero.
- **Temas:** las páginas del sitio y un pedido en curso, en los cuatro temas, en escritorio y en un celular de 360 px. Fallan si algo se sale de la pantalla, un campo queda aplastado o hay errores de JavaScript.

La CI (`.github/workflows/restaurante.yml`) corre lo anterior y levanta el sitio de producción completo con Docker, solo cuando cambia la carpeta `restaurante/`.

## Producción

La guía paso a paso está en [`docs/restaurante/despliegue.md`](../docs/restaurante/despliegue.md): servidor, dominio, correo, pasarelas, copias de seguridad, actualizaciones y la lista antes de abrir. `infra/produccion` trae todo listo para un servidor con Docker:

```bash
cd infra/produccion
cp .env.example .env          # dominios, claves y correo
docker compose up -d --build  # base de datos, migraciones, API, sitio y HTTPS
```

## Contenido de demostración

Nombre, direcciones, teléfonos, platos, precios, equipo y reseñas son ficticios y están marcados como demo. Las fotos son de Unsplash (licencia libre) y se cargan desde su CDN.
