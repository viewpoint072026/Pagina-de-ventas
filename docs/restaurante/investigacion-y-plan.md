# Página de restaurante · Investigación y plan de tareas

> Catálogo de páginas de View Point · segunda página (después de la tienda de moda).
> Fecha: 19 de diciembre de 2026. Estado: plan aprobado para empezar; la página aún no se construye.

## 1. Decisiones de partida

| Tema | Decisión |
| --- | --- |
| Tipo de restaurante | Plantilla versátil que cubre **todos** los estilos: casual, gourmet, comida rápida y café. |
| Contenido | No hay nombre, logo, menú ni fotos: se usa contenido de demostración (sección 4), marcado como demo y removible, igual que en la tienda. |
| Funciones | Todas: menú con precios, reservas, pedidos a domicilio y para recoger, galería, reseñas, mapa, WhatsApp, eventos y más (sección 5). |
| Idioma | Español por defecto, con botón para cambiar a inglés. |
| Tecnología | La misma de la tienda del catálogo (rama `feat/tienda-inicial`). |
| Referencias | Investigación propia (sección 3). |
| Ubicación del código | Carpeta `restaurante/` en este repositorio, con su propio `apps/web` y `apps/api`, separada de la tienda. |

## 2. Tecnología y convenciones heredadas de la tienda

La tienda de moda (PR #1 de este repositorio) fija el estándar del catálogo. La página de restaurante lo copia tal cual:

| Parte | Tecnología |
| --- | --- |
| Web | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4 con tokens en `@theme` dentro de `globals.css` |
| API | NestJS 11, Prisma 6, PostgreSQL 16 |
| Monorepo | npm workspaces: `apps/web` y `apps/api` |
| Sesión | JWT de 15 min + refresh rotativo en cookie httpOnly, bloqueo tras 5 intentos |
| Pagos | Wompi, Mercado Pago, PayU y contra entrega; cada pasarela aparece solo con sus credenciales; validación de firma y monto; total calculado en el servidor |
| Correo | `MAIL_DRIVER` (Mailpit en desarrollo, SMTP en producción) |
| Infra | Dockerfiles de API y web, `docker-compose.yml` para desarrollo, CI en GitHub Actions |
| Demo | Contenido con `isDemo` y comando `--remove-demo` |
| Moneda y país | COP, Colombia (direcciones por departamento, WhatsApp con indicativo 57) |
| Idioma del código y textos | Español (rutas, comentarios, README) |

Piezas que se pueden reutilizar casi sin cambios: autenticación y cuentas, adaptadores de pago y webhooks, correo, almacenamiento de fotos, utilidades de dinero y texto, componentes de layout (Header, Footer, Section, PageHeader, Toast, QtyStepper, CartDrawer) y el armazón del panel `/admin`.

## 3. Investigación: lo mejor de cada página

### 3.1 Ejemplos analizados

| Restaurante | Estilo | Lo que tomamos |
| --- | --- | --- |
| [Monster Vegan](https://themonstervegan.com/) | Casual con personalidad | Botones de **Ordenar** y **Reservar** siempre visibles; barra fija en móvil; mensaje honesto: «pedir directo es más barato que en las apps». |
| [Que Vida Tacos](https://quevidatacos.com/) | Casual, varias sedes | Fotografía de alto nivel y tipografía elegante; **varias sedes sin saturar el inicio**. |
| [Forage](https://www.eatforage.com/) | Rápida saludable | Fotos grandes, títulos claros y **camino muy corto del inicio al pago**; promoción de la bebida de la casa. |
| [Ottavio's](https://www.ottavio.com/) | Italiano con panadería y café | Entrada segmentada (restaurante, panadería, café); **páginas propias para platos clave** (posicionamiento en Google); reseñas destacadas. |
| [Kuma's Corner](https://kumascorner.com/) | Hamburguesas y cerveza | Marca fuerte; prensa (Food Network, TIME); **«Plato del mes»** como razón para volver; sección de comunidad. |
| Doo-Dah Diner | Diner familiar | Prueba social en el inicio, **corazones en los platos más pedidos**, botón de **lista de espera**. |
| [Rebel Cheese](https://rebelcheese.com/) | Deli | **Filtros por sabor y textura** en el menú; interfaz de accesibilidad; preguntas frecuentes. |
| [Metro Pizza](https://metropizza.com/) | Pizzería familiar desde 1928 | Historia y fotos de familia; **botón de pedido fijo en móvil**; clases y noches temáticas como eventos. |
| [Saffy's](https://www.saffysla.com/) | Restaurante + café | **Secciones separadas para mañana y noche**; ilustraciones animadas; transparencia en cargos. |
| [SushiMe Roll'n](https://sushimerolln.com/) | Sushi | Promociones visibles, fotos de los más vendidos, premios y reseñas. |
| [Talat Market](https://talatmarketatl.com/) | Tailandés | **Reserva, ubicación y horario en el primer pantallazo**; diseño limpio centrado en la comida. |
| Quay (Sídney) | Alta cocina | Páginas para chef, equipo y eventos privados junto a menú y reservas. |
| MOXHE (Australia) | Mariscos | **Formulario de reserva por pasos** que pide una o dos cosas por pantalla; video de fondo. |
| CRUDO (Países Bajos) | Vegano minimalista | El color de fondo cambia por sección del menú. |
| Hualalai Grille | Hawaiano | Categorías del menú como paneles; la foto del plato aparece al tocarlo. |
| Plantillas Framer (Luxdin, NoirNosh, Grace, Tangerine, Patty) | Gourmet, café, rápida | Un **tema visual por estilo**: oscuro y dorado para gourmet, claro y alegre para café, menú primero para rápida. |

### 3.2 Lo que convierte visitas en reservas y pedidos

1. **Una acción principal clara** (Reservar u Ordenar) donde la gente la espera, y fija en móvil.
2. **Menú en texto real**, nunca PDF ni imagen: precios, descripciones, fotos, «más pedidos», filtros por dieta y alérgenos.
3. **Móvil primero**: botones grandes, carga rápida, checkout corto. Más del 70 % de los pedidos de comida se hacen desde el celular (cifra citada por la industria, sin fuente primaria).
4. **Prueba social**: reseñas recientes, calificación, prensa y premios cerca de los botones.
5. **Información esencial arriba**: dirección, horario (con «Abierto ahora»), teléfono y mapa.
6. **Pedido directo**: en Colombia las apps cobran entre 15 % y 35 % por pedido (Rappi publica 25 % + 2 % de tarifa en Colombia; Acodrés reportó 15–35 % en 2023). La web y WhatsApp deben ser el canal propio, y conviene decirle al cliente que pedir directo le sale mejor.
7. **Fidelización**: captura de correo, cupones, tarjetas de regalo y razones para volver (plato del mes, eventos).
8. **SEO local**: datos estructurados `Restaurant` con `servesCuisine`, `menu`, `priceRange`, `openingHoursSpecification`, `address`, `geo` y `telephone` (guía de Google), perfil de Google Business actualizado y páginas por plato.
9. **Código QR en mesas** que abre el menú del día.
10. **Accesibilidad**: contraste, navegación por teclado y textos alternativos.

### 3.3 Errores comunes que evitamos

Menús en PDF desactualizados, checkouts de cinco pasos o más, plugins de pedidos lentos, depender solo de Rappi o Uber Eats, horarios desactualizados y animaciones que tapan los botones.

## 4. Propuesta de nombre, concepto y contenido de ejemplo

### 4.1 Concepto: un restaurante que vive todo el día

Para que una sola demo muestre los cuatro estilos, el restaurante ficticio cambia según la hora:

| Momento | Estilo | Qué muestra la demo |
| --- | --- | --- |
| 7:00–11:30 · **Café** | Café de especialidad y panadería | Desayunos, café colombiano por origen, pan del día |
| 12:00–15:00 · **Almuerzo** | Rápida / casual | Menú del día (el «corrientazo» bien hecho), bowls, hamburguesas, pedido para llevar |
| 18:00–23:00 · **Cena** | Gourmet | Menú de degustación de 7 tiempos, maridaje, carta de vinos y cocteles |
| Fines de semana | Eventos | Brunch, noches de música en vivo, clases de cocina |

Además, el panel tiene un selector de **tipo de restaurante** (Casual, Gourmet, Rápida, Café) que cambia paleta, tipografía, orden de secciones del inicio y módulos activos. Así la plantilla sirve para cualquier cliente real con solo ajustar la configuración.

### 4.2 Ideas de nombre

| Nombre | Por qué funciona |
| --- | --- |
| **Casa Leña** *(recomendado)* | Corto, cálido, fácil de pronunciar en español e inglés; sugiere cocina de fuego sin encasillar el tipo de comida. Eslogan: «Cocina de fuego, café y barra». |
| Fogón Alma | Muy colombiano; transmite cocina casera con alma. |
| Mesa Andina | Ubica la cocina en Colombia y los Andes; suena gourmet. |
| La Alacena | Familiar y versátil, ideal para café y almuerzo. |
| Brasa & Grano | Une los dos extremos del día: la brasa de la noche y el grano del café. |

### 4.3 Identidad visual propuesta (tema por defecto «Casa Leña»)

- **Colores:** carbón `#1C1A17`, crema `#F6F1E7`, terracota `#C4622D`, oliva `#6B7046`, oro viejo `#B8955A`.
- **Tipografía:** títulos en una serif editorial (Fraunces o Cormorant), texto en Manrope (la misma de la tienda).
- **Fotografía:** Unsplash con licencia libre desde su CDN, como en la tienda; tonos cálidos, luz natural, manos cocinando.
- **Temas alternos:** Gourmet (negro y dorado), Café (crema y café), Rápida (alto contraste y color fuerte).

### 4.4 Contenido de demostración

- **Sede principal:** Casa Leña Chapinero, Bogotá (dirección ficticia), y una segunda sede en Medellín para mostrar varias sedes.
- **Menú:** unos 60 platos en 10 categorías (Café, Panadería, Desayunos, Entradas, Platos fuertes, Menú del día, Hamburguesas y bowls, Postres, Bebidas, Vinos y cocteles), cada uno en español e inglés, con precio en COP, foto, etiquetas (vegetariano, vegano, sin gluten, picante, nuevo, más pedido) y alérgenos.
- **Menú de degustación:** 7 tiempos con maridaje opcional.
- **Eventos:** 4 eventos de ejemplo (noche de jazz, clase de arepas, brunch de domingo, cena de maridaje).
- **Equipo:** chef ejecutivo, pastelera y barista ficticios con biografía.
- **Reseñas:** 25 reseñas de ejemplo con calificación.
- **Cupones:** `BIENVENIDA10` y `RECOGEENTIENDA`.
- Todo marcado con `isDemo` y removible.

## 5. Funciones de la página

### 5.1 Sitio público

| Sección | Detalle |
| --- | --- |
| Inicio | Hero con foto o video, botones Reservar y Ordenar, «Abierto ahora», plato del mes, más pedidos, reseñas, eventos próximos, galería, ubicación. El orden cambia según el tipo de restaurante. |
| Menú | Carta por categorías con barra de categorías fija, búsqueda, filtros por dieta y alérgenos, fotos, «más pedidos», menú del día y menú de degustación. Página propia por plato (SEO). Modo **QR para mesas**. Menú distinto por sede y por horario. |
| Reservas | Formulario por pasos (fecha, hora, personas, zona: salón, terraza o barra; ocasión especial, notas). Disponibilidad real por franjas y capacidad. Confirmación por correo y enlace a WhatsApp, enlace para cancelar o cambiar, recordatorio. **Lista de espera** cuando no hay cupo. |
| Pedidos | Domicilio y para recoger: carrito con modificadores (término de la carne, adiciones, sin cebolla), zonas de entrega con costo y pedido mínimo, pedido programado, propina opcional, cupones, pago con Wompi, Mercado Pago, PayU o contra entrega, y seguimiento del estado (recibido, en preparación, en camino, entregado). Alternativa: **enviar el pedido por WhatsApp** con el resumen armado. |
| Eventos | Calendario, ficha del evento, inscripción o compra de cupo, y formulario de **eventos privados** (cumpleaños, empresas). |
| Nosotros | Historia, chef y equipo, proveedores locales, prensa y premios. |
| Galería | Comida, lugar y eventos con visor a pantalla completa y filtros. |
| Reseñas | Reseñas propias moderadas con calificación, promedio y enlace para dejar reseña en Google. |
| Ubicación y contacto | Mapa (OpenStreetMap, sin llave de API, o Google Maps si hay llave), cómo llegar, horario por sede, parqueadero, formulario de contacto. |
| Extras | Tarjetas de regalo, boletín, preguntas frecuentes, páginas legales (privacidad, términos, Habeas Data), página 404. |
| Global | Botón flotante de WhatsApp, botón ES/EN, barra fija en móvil con Reservar y Ordenar, aviso de cookies. |

### 5.2 Cuenta del cliente

Registro e inicio de sesión (reutilizados de la tienda), mis reservas, mis pedidos con «volver a pedir», direcciones y platos favoritos.

### 5.3 Panel de administración `/admin`

Resumen del día (reservas, pedidos, ventas), configuración del restaurante (nombre, logo, tipo, tema, redes, WhatsApp), sedes y horarios (incluye festivos y cierres), menú (categorías, platos, modificadores, fotos, disponibilidad, «agotado hoy»), reservas (calendario, capacidad por franja y zona, lista de espera), pedidos (tablero en tiempo real por estado), zonas de domicilio, eventos e inscripciones, galería, reseñas (moderación), cupones y tarjetas de regalo, mensajes y usuarios.

### 5.4 Idioma ES / EN

- Rutas con prefijo: español en `/` y inglés en `/en/...`, con `hreflang` y sitemap por idioma.
- Textos fijos en diccionarios (`es.json`, `en.json`); contenido de la base de datos con campos traducibles (nombre, descripción) y respaldo al español si falta la traducción.
- El botón ES/EN mantiene la página actual y recuerda la elección en una cookie.
- Correos de reserva y pedido en el idioma del cliente.

## 6. Plan de tareas

Cada tarea es un chat independiente. Las que están en el mismo nivel pueden avanzar en paralelo una vez termina la anterior.

| # | Tarea | Depende de | Entrega |
| --- | --- | --- | --- |
| 0 | Investigación y plan *(este documento)* | — | Este archivo |
| 1 | **Base del proyecto y diseño** | 0 | Monorepo en `restaurante/` (copiando la estructura de la tienda), Docker, CI, sistema de temas (Casual, Gourmet, Rápida, Café), tokens de diseño, Header, Footer, barra móvil, botón de WhatsApp, botón ES/EN e infraestructura de idiomas. |
| 2 | **Modelo de datos, API base y panel** | 1 | Esquema Prisma completo (sedes, horarios, menú, modificadores, reservas, pedidos, eventos, reseñas, galería, cupones, usuarios), autenticación reutilizada, armazón del panel `/admin`, configuración del restaurante y seed bilingüe de demostración. |
| 3 | **Menú digital** | 2 | Carta pública con filtros, búsqueda, página por plato, menú del día y de degustación, modo QR y administración del menú. |
| 4 | **Reservas y lista de espera** | 2 | Formulario por pasos, motor de disponibilidad, correos, cancelación o cambio, lista de espera y calendario en el panel. |
| 5 | **Pedidos a domicilio y para recoger** | 3 | Carrito con modificadores, zonas de entrega, checkout con las pasarelas de la tienda, seguimiento del pedido, pedido por WhatsApp y tablero de pedidos en el panel. |
| 6 | **Eventos, eventos privados y tarjetas de regalo** | 2 | Calendario, inscripciones con pago, formulario de eventos privados, tarjetas de regalo y su administración. |
| 7 | **Contenido de marca** | 2 | Inicio completo, Nosotros, galería, reseñas, ubicación con mapa, contacto, preguntas frecuentes, boletín y páginas legales. |
| 8 | **Cuenta del cliente** | 4 y 5 | Mis reservas, mis pedidos con «volver a pedir», direcciones y favoritos. |
| 9 | **SEO, rendimiento y accesibilidad** | 3 a 8 | Datos estructurados `Restaurant` y `Menu`, sitemap con `hreflang`, metadatos por idioma, imágenes optimizadas, revisión de accesibilidad y Lighthouse. |
| 10 | **Pruebas finales, documentación y despliegue** | 9 | Pruebas e2e de reservas y pedidos, revisión visual en móvil y escritorio de los cuatro temas, README y guía de despliegue. |

Orden sugerido: 1 → 2 → (3, 4, 6, 7 en paralelo) → 5 → 8 → 9 → 10.

Cada tarea entrega un PR con pruebas, `npm run lint` y `npm run build` sin errores, y se revisa visualmente antes de cerrar.

## 7. Fuentes

- [Owner.com: Best Restaurant Websites (2026)](https://www.owner.com/blog/best-restaurant-websites)
- [Toast: Which restaurant website features convert visitors into customers](https://pos.toasttab.com/ca/blog/on-the-line/which-restaurant-website-features-convert-visitors-into-customers)
- [Framer: 20 best restaurant website examples](https://www.framer.com/ja/blog/restaurant-website-design-examples/)
- [Vintage Agency: 12 yummy examples of the best restaurant websites](https://vintage.agency/blog/12-yummy-examples-of-the-best-restaurant-websites)
- [Bravix Creative: Why most restaurant websites still fail at online ordering in 2026](https://dev.to/bravix_creative/why-most-restaurant-websites-still-fail-at-online-ordering-in-2026-3c92)
- [Colombia Move: Clientes para tu restaurante sin comisiones de apps en Colombia](https://colombiamove.com/blog/conseguir-clientes-restaurante-sin-comisiones-apps-colombia/)
- [Google: Datos estructurados de negocio local](https://developers.google.com/search/docs/appearance/structured-data/local-business)
- [Awwwards: Food & Drink](https://www.awwwards.com/inspiration_search/food-drink/)
