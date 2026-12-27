# Casa Leña · Guía de despliegue

Cómo publicar el sitio en un servidor propio, paso a paso. Todo corre con Docker: base de datos, API, sitio web y HTTPS automático. Los archivos están en [`restaurante/infra/produccion`](../../restaurante/infra/produccion).

## Lo que debes tener antes

| Qué | Para qué | Notas |
| --- | --- | --- |
| Servidor | Alojar el sitio | Linux (Ubuntu 24.04, por ejemplo) con 2 CPU, 4 GB de RAM y 40 GB de disco como punto de partida. Compilar el sitio es lo que más memoria pide. |
| Dominio | La dirección del sitio | Se usa el dominio para el sitio y un subdominio para la API: `mirestaurante.co` y `api.mirestaurante.co`. |
| Correo de envío (SMTP) | Confirmaciones de reservas y pedidos | Cualquier proveedor con SMTP. **Obligatorio:** sin él la API no arranca. |
| Llaves de Wompi, Mercado Pago o PayU | Cobrar en línea | Opcional. Sin llaves, el sitio recibe pedidos contra entrega y no muestra pagos en línea. |
| Datos reales | Reemplazar los de demostración | Nombre, NIT, direcciones, horarios, carta, precios y fotos. |
| Revisión de un abogado | Términos, privacidad y tratamiento de datos | Los textos del sitio son modelos. |

## 1. Dominio

En el panel del dominio crea dos registros **A** hacia la IP del servidor:

| Nombre | Tipo | Valor |
| --- | --- | --- |
| `@` (mirestaurante.co) | A | IP del servidor |
| `api` (api.mirestaurante.co) | A | IP del servidor |

La API **debe** ser un subdominio del mismo dominio: con dominios distintos el navegador no guarda la sesión de los clientes ni la del panel.

Si quieres que `www` también funcione, crea su registro A y agrega esto al final de `Caddyfile`:

```
www.mirestaurante.co {
	redir https://mirestaurante.co{uri} permanent
}
```

## 2. Servidor

1. Instala Docker con su complemento Compose: [guía oficial para Ubuntu](https://docs.docker.com/engine/install/ubuntu/).
2. Abre solo los puertos **22** (SSH), **80** y **443**. La base de datos y la API no quedan expuestas directamente.
3. Descarga el proyecto:

```bash
git clone https://github.com/viewpoint072026/Pagina-de-ventas.git
cd Pagina-de-ventas/restaurante/infra/produccion
cp .env.example .env
chmod 600 .env
```

## 3. Configuración

Llena `.env`. Lo mínimo:

```bash
SITE_DOMAIN=mirestaurante.co          # sin https://
API_DOMAIN=api.mirestaurante.co
POSTGRES_PASSWORD=…                   # openssl rand -hex 32
JWT_ACCESS_SECRET=…                   # otra, también con openssl rand -hex 32
SMTP_URL=smtps://usuario:clave@smtp.proveedor.com:465
MAIL_FROM=Mi Restaurante <no-reply@mirestaurante.co>
```

- Si el usuario o la clave del correo tienen símbolos (`@`, `:`, `/`, `#`), escríbelos codificados: `@` es `%40`.
- Guarda una copia de `.env` en un lugar seguro. Nunca lo subas al repositorio.
- `POSTGRES_PASSWORD` se fija en el primer arranque; cambiarla después en `.env` no la cambia en la base.
- Cambiar `JWT_ACCESS_SECRET` invalida los enlaces de pedidos, inscripciones y tarjetas ya enviados por correo.

## 4. Primer arranque

```bash
docker compose up -d --build
docker compose ps
```

La primera vez tarda varios minutos porque compila todo. Se crean las tablas, arrancan la API y el sitio, y Caddy pide los certificados HTTPS. Al terminar, `api`, `web` y `postgres` aparecen como `healthy`, y `https://api.mirestaurante.co/health` responde.

Crea la cuenta del panel. El espacio al comienzo evita que la clave quede en el historial de la terminal:

```bash
 docker compose run --rm herramientas npm run create-admin -- tu@correo.co 'UnaClaveLarga123' Nombre Apellido
```

El panel queda en `https://mirestaurante.co/admin`. El mismo comando sirve para recuperar el acceso si se pierde la clave.

## 5. Contenido

Hay dos caminos:

- **Partir de la demostración** (recomendado): carga el contenido de ejemplo y edítalo desde el panel.

  ```bash
  docker compose run --rm herramientas npm run seed
  ```

- **Empezar de cero:** crea todo desde el panel. Mientras no haya sedes, el sitio muestra los datos de contacto de ejemplo.

Orden sugerido en el panel: Configuración (nombre, tipo de restaurante, logo, contacto, datos legales), Sedes (dirección, horario, zonas del salón y de domicilio), Menú, y después eventos, equipo y galería. Los cambios se ven en el sitio en un minuto.

**Antes de abrir al público**, borra lo que quede de demostración:

```bash
docker compose run --rm herramientas npm run seed -- --remove-demo
```

Este paso no es opcional si cargaste la demo: quita las reseñas inventadas, los cupones públicos y una tarjeta de regalo de ejemplo con saldo. Lo que hayas editado en el menú se conserva. La sede principal y la configuración también se conservan y debes dejarlas con tus datos. Haz una copia de seguridad antes (paso 8) y no vuelvas a correr `npm run seed` después.

## 6. Precalentar el sitio

El sitio se compila sin la API, así que cada página nace con datos de ejemplo y se actualiza con su primera visita. Después de cada `up --build`, visita todas dos veces para que ningún cliente vea esa primera versión:

```bash
for vuelta in 1 2; do
  curl -s https://mirestaurante.co/sitemap.xml | grep -o '<loc>[^<]*' | cut -c6- | xargs -n1 -P4 curl -s -o /dev/null
  sleep 5
done
```

Si la primera vuelta del mapa del sitio sale incompleta, repite el comando un minuto después.

## 7. Pagos en línea

Cada pasarela aparece en el sitio cuando sus llaves **de producción** están en `.env`. La API confirma cada pago con una notificación firmada, así que estas direcciones deben quedar bien:

| Pasarela | Variables | Dirección de notificación |
| --- | --- | --- |
| Wompi | `WOMPI_ENV`, `WOMPI_PUBLIC_KEY` (`pub_prod_…`), `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET` | `https://api.mirestaurante.co/payments/webhooks/wompi`. **Debes escribirla** en el panel de Wompi como URL de eventos de producción ([documentación](https://docs.wompi.co/docs/colombia/eventos/)). |
| Mercado Pago | `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | `https://api.mirestaurante.co/payments/webhooks/mercadopago`. El sitio la envía en cada cobro; en «Tus integraciones» → Webhooks configúrala en modo productivo con el evento «Pagos» para obtener la clave secreta ([documentación](https://www.mercadopago.com.co/developers/es/docs/checkout-pro/payment-notifications)). |
| PayU | `PAYU_ENV=production`, `PAYU_MERCHANT_ID`, `PAYU_ACCOUNT_ID`, `PAYU_API_KEY` | El sitio la envía en cada cobro. No hay que configurarla. |

Aplica los cambios con `docker compose up -d` y **haz una compra real pequeña con cada pasarela**. Comprueba que el pedido pase a pagado en `/admin/pedidos` y reembólsalo desde el panel de la pasarela. Las pruebas automáticas del proyecto usan una pasarela simulada, así que esta compra es la única comprobación completa.

Los reembolsos se hacen siempre en la pasarela y se registran en el panel; el sitio no devuelve dinero.

## 8. Copias de seguridad

Lo que hay que guardar es la base de datos y las fotos subidas. `./copia.sh` guarda las dos en `copias/` y borra las de más de 14 días. Prográmala cada noche con `crontab -e`:

```
0 4 * * * /ruta/a/restaurante/infra/produccion/copia.sh
```

Las copias tienen datos personales de clientes. Pásalas a otro lugar cifrado: si se pierde el servidor, se pierden con él.

Para restaurar una copia (reemplaza los datos actuales):

```bash
docker compose stop api web
docker compose exec -T postgres pg_restore -U restaurante -d restaurante --clean --if-exists < copias/base-2027-01-15.dump
docker compose up -d
docker compose exec -T api tar -xz -C /app/apps/api/storage < copias/fotos-2027-01-15.tar.gz
```

Prueba la restauración una vez antes de necesitarla.

## 9. Actualizar y volver atrás

```bash
./copia.sh
git log -1 --format=%h            # anota la versión actual
git pull
docker compose up -d --build      # aplica las migraciones y reinicia
```

Luego precalienta (paso 6). Para volver a la versión anterior:

```bash
git checkout <versión anotada>
docker compose up -d --build
```

Las migraciones no se deshacen solas. Si la versión nueva cambió la base y la anterior no funciona con ella, restaura la copia.

Cambiar de dominio también exige `--build`, porque queda dentro del sitio compilado. Usa **una sola copia** del servicio `api`: los recordatorios, el envío de tarjetas y la cancelación de pedidos sin pagar corren dentro de él.

## 10. Correo y buscadores

- **Correo:** publica en el dominio los registros SPF y DKIM que te dé el proveedor, y uno DMARC. Sin ellos, las confirmaciones pueden llegar a spam. Haz una reserva de prueba con Gmail y Outlook.
- **Google:** agrega el dominio en [Search Console](https://search.google.com/search-console) y envía `https://mirestaurante.co/sitemap.xml`. Pon la dirección del sitio en tu ficha de Google.

## Lista antes de abrir

- [ ] El panel abre en `/admin` y la clave es larga y propia.
- [ ] Nombre, NIT, direcciones, teléfonos, WhatsApp y horarios son los reales en todas las sedes.
- [ ] La carta, los precios y los alérgenos están revisados por la cocina.
- [ ] Se corrió `--remove-demo` y no quedan reseñas, cupones ni eventos de ejemplo.
- [ ] Un abogado revisó términos, privacidad y tratamiento de datos.
- [ ] Una reserva de prueba llega por correo y aparece en `/admin/reservas`.
- [ ] Un pedido contra entrega aparece en `/admin/pedidos`.
- [ ] Una compra real pequeña por cada pasarela quedó como pagada.
- [ ] La copia de seguridad corre sola y se probó restaurarla.
- [ ] El sitio se revisó en un celular, en español y en inglés.

## Si algo falla

Mira primero los registros: `docker compose logs --tail 100 api` (o `web`, `caddy`, `herramientas`).

| Qué pasa | Causa probable |
| --- | --- |
| `api` se reinicia sin parar | Falta o es inválida una variable de `.env`; el registro dice cuál. |
| `herramientas` termina con error | La migración falló. Casi siempre es la clave de la base: cambió en `.env` después del primer arranque. |
| El navegador dice que el sitio no es seguro | Los registros A aún no apuntan al servidor o el puerto 80 está cerrado. Revisa `logs caddy`. |
| El sitio muestra «Casa Leña» o datos de ejemplo | Falta precalentar (paso 6), o la configuración no se ha guardado en el panel. |
| No deja ingresar o la sesión se cierra | `API_DOMAIN` no es un subdominio de `SITE_DOMAIN`, o cambió el dominio sin `--build`. |
| No llegan correos | Usuario o clave de `SMTP_URL`, o el proveedor aún no verificó el dominio. |
| El pago se hizo pero el pedido sigue pendiente | La dirección de notificación o el secreto de eventos no coinciden con la pasarela. |
| La compilación se detiene sin mensaje claro | Poca memoria: agrega memoria de intercambio o usa un servidor de 4 GB. |

## Otro alojamiento

El sitio y la API son dos imágenes Docker normales, así que también sirven en un servicio administrado (con PostgreSQL 16 aparte). Hay que respetar lo mismo: API en un subdominio del sitio, una sola copia de la API, un disco persistente en `/app/apps/api/storage`, las migraciones con la imagen `tools` antes de arrancar y los dominios como argumentos al construir la imagen web.
