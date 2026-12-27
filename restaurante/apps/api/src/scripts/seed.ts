/**
 * Carga el contenido de demostración de Casa Leña (idempotente, se puede correr varias veces).
 *   npm run seed                  → configuración, sedes con horario y festivos, menú bilingüe (60 platos),
 *                                   degustación, eventos, equipo, reseñas, galería, cupones y la operación
 *                                   de ejemplo de hoy (reservas, lista de espera y pedidos)
 *   npm run seed -- --remove-demo → borra todo lo marcado como demo
 */
import "reflect-metadata";
import { existsSync } from "fs";
if (existsSync(".env")) process.loadEnvFile(".env");
import { PrismaClient, type OrderStatus, type OrderType, type PaymentMethod, type ReservationStatus } from "@prisma/client";
import { randomToken, sha256 } from "../common/crypto";
import { bogotaDate, dateOnly } from "../restaurant/time";
import { CATEGORIES, COUPONS, DEMO_GUESTS, DISHES, EVENTS, GALLERY, LOCATIONS, REVIEWS, SETTINGS, TASTING_MENU, TEAM, specialDays } from "./demo-content";

const prisma = new PrismaClient();

/** Categorías de donde salen los platos de los pedidos de ejemplo. */
const DEMO_ORDER_CATEGORIES = ["hamburguesas-y-bowls", "platos-fuertes", "menu-del-dia", "bebidas", "postres"];

/** Pseudoaleatorio determinista para que el seed sea reproducible. */
function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Instante para una fecha y hora de Bogotá. */
const at = (ymd: string, hhmm: string) => new Date(`${ymd}T${hhmm}:00-05:00`);

export async function seed(client: PrismaClient = prisma, opts: { quiet?: boolean; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const today = bogotaDate(now);
  const log = (m: string) => !opts.quiet && console.log(m);

  // Configuración: solo se llena si nunca se ha guardado desde el panel.
  const current = await client.restaurantSettings.findUnique({ where: { id: 1 } });
  if (!current) await client.restaurantSettings.create({ data: { id: 1, ...SETTINGS, isDemo: true } });
  // Una demo creada antes de que existiera el campo lo recibe al volver a correr el seed.
  else if (current.isDemo && !current.cuisine) await client.restaurantSettings.update({ where: { id: 1 }, data: { cuisine: SETTINGS.cuisine, cuisineEn: SETTINGS.cuisineEn } });

  // Sedes, horario, festivos, zonas del salón y zonas de domicilio.
  const hasMain = Boolean(await client.location.findFirst({ where: { isMain: true, isDemo: false } }));
  const locationIds = new Map<string, string>();
  for (const l of LOCATIONS) {
    const { hours, areas, zones, ...data } = l;
    let loc = await client.location.findUnique({ where: { slug: l.slug } });
    if (!loc) {
      loc = await client.location.create({
        data: {
          ...data,
          isMain: data.isMain && !hasMain,
          isDemo: true,
          hours: { create: hours.map(([dayOfWeek, open, close]) => ({ dayOfWeek, open, close })) },
          areas: { create: areas.map((a, i) => ({ ...a, sortOrder: i })) },
          deliveryZones: { create: zones.map((z, i) => ({ ...z, sortOrder: i })) },
        },
      });
    }
    locationIds.set(l.slug, loc.id);
    const year = Number(today.slice(0, 4));
    for (const d of specialDays(year)) {
      if (d.date < today) continue;
      const { date, ...rest } = d;
      await client.specialDay.upsert({ where: { locationId_date: { locationId: loc.id, date: dateOnly(date) } }, create: { locationId: loc.id, date: dateOnly(date), ...rest }, update: {} });
    }
  }

  // Menú.
  const categoryIds = new Map<string, string>();
  for (const [i, c] of CATEGORIES.entries()) {
    const cat = await client.menuCategory.upsert({ where: { slug: c.slug }, create: { ...c, sortOrder: i, isDemo: true }, update: {} });
    categoryIds.set(c.slug, cat.id);
  }
  let createdDishes = 0;
  for (const [i, d] of DISHES.entries()) {
    if (await client.dish.findUnique({ where: { slug: d.slug }, select: { id: true } })) continue;
    await client.dish.create({
      data: {
        slug: d.slug,
        categoryId: categoryIds.get(d.category)!,
        name: d.name,
        nameEn: d.nameEn,
        description: d.description,
        descriptionEn: d.descriptionEn,
        price: d.price,
        image: d.image,
        tags: d.tags ?? [],
        allergens: d.allergens ?? [],
        services: d.services ?? [],
        calories: d.calories,
        isDishOfMonth: d.dishOfMonth ?? false,
        soldCount: d.soldCount,
        sortOrder: i,
        isDemo: true,
        locations: d.onlyAt ? { create: d.onlyAt.map((slug) => ({ locationId: locationIds.get(slug)! })) } : undefined,
        modifierGroups: {
          create: (d.modifiers ?? []).map((g, gi) => ({
            name: g.name,
            nameEn: g.nameEn,
            minSelect: g.min,
            maxSelect: g.max,
            sortOrder: gi,
            options: { create: g.options.map(([name, nameEn, priceDelta, isDefault], oi) => ({ name, nameEn, priceDelta, isDefault: isDefault ?? false, sortOrder: oi })) },
          })),
        },
      },
    });
    createdDishes++;
  }
  // Un plato «agotado hoy» para mostrar el estado en el panel.
  await client.dish.updateMany({ where: { slug: "pulpo-a-la-brasa", isDemo: true }, data: { soldOutUntil: at(bogotaDate(now, 1), "05:00") } });

  if (!(await client.tastingMenu.findUnique({ where: { slug: TASTING_MENU.slug } }))) {
    const { courses, ...menu } = TASTING_MENU;
    await client.tastingMenu.create({ data: { ...menu, isDemo: true, courses: { create: courses.map((c, i) => ({ ...c, position: i + 1 })) } } });
  }

  // Eventos (fechas relativas a hoy; se conservan si ya existen).
  for (const e of EVENTS) {
    if (await client.event.findUnique({ where: { slug: e.slug } })) continue;
    const { inDays, weekday, at: time, hours, ...data } = e;
    let offset = inDays;
    while (weekday !== undefined && new Date(`${bogotaDate(now, offset)}T12:00:00Z`).getUTCDay() !== weekday) offset++;
    const startsAt = at(bogotaDate(now, offset), time);
    await client.event.create({
      data: { ...data, locationId: locationIds.get("chapinero"), startsAt, endsAt: new Date(startsAt.getTime() + hours * 3_600_000), isDemo: true },
    });
  }

  if ((await client.teamMember.count({ where: { isDemo: true } })) === 0) {
    await client.teamMember.createMany({ data: TEAM.map((t, i) => ({ ...t, sortOrder: i, isDemo: true })) });
  }
  if ((await client.review.count({ where: { isDemo: true } })) === 0) {
    await client.review.createMany({
      data: REVIEWS.map((r, i) => ({
        authorName: r.author,
        rating: r.rating,
        title: r.title,
        body: r.body,
        locale: r.locale ?? "es",
        source: r.source ?? "SITE",
        status: r.pending ? "PENDING" : "APPROVED",
        featured: r.featured ?? false,
        locationId: locationIds.get(i % 4 === 3 ? "medellin" : "chapinero"),
        isDemo: true,
        createdAt: new Date(now.getTime() - (2 + i * 4) * 86_400_000),
      })),
    });
  }
  if ((await client.galleryImage.count({ where: { isDemo: true } })) === 0) {
    await client.galleryImage.createMany({ data: GALLERY.map((g, i) => ({ ...g, sortOrder: i, isDemo: true })) });
  }
  // Una tarjeta de regalo activa para probar la consulta de saldo (código CL-CASA-LENA-2027).
  if (!(await client.giftCard.findUnique({ where: { code: "CL-CASA-LENA-2027" } }))) {
    const paidAt = new Date(now.getTime() - 20 * 86_400_000);
    await client.giftCard.create({
      data: {
        code: "CL-CASA-LENA-2027", initialAmount: 150_000, balance: 92_000, status: "ACTIVE", paidAt, expiresAt: new Date(paidAt.getTime() + 365 * 86_400_000),
        purchaserName: "Camila Duarte", purchaserEmail: "camila@example.com", recipientName: "Sofía Duarte", recipientEmail: "sofia@example.com",
        message: "¡Feliz cumpleaños! Para que disfrutes el menú de degustación.", deliveredAt: paidAt, issuedByAdmin: true, isDemo: true,
        transactions: { create: [
          { amount: 150_000, balance: 150_000, note: "Vendida en el restaurante", createdAt: paidAt },
          { amount: -58_000, balance: 92_000, note: "Consumo en el restaurante · mesa 12", createdAt: new Date(paidAt.getTime() + 6 * 86_400_000) },
        ] },
      },
    });
  }
  for (const c of COUPONS) await client.coupon.upsert({ where: { code: c.code }, create: { ...c, isDemo: true }, update: {} });

  await seedToday(client, now, locationIds);
  log(`Contenido demo listo: ${DISHES.length} platos en ${CATEGORIES.length} categorías (${createdDishes} nuevos), ${LOCATIONS.length} sedes, ${EVENTS.length} eventos, ${REVIEWS.length} reseñas y la operación de ejemplo de hoy.`);
}

/**
 * Reservas, lista de espera y pedidos de ejemplo de hoy y de la última semana, para que el resumen
 * del panel tenga datos. Se regeneran en cada seed (se borran los demo anteriores).
 */
async function seedToday(client: PrismaClient, now: Date, locationIds: Map<string, string>) {
  const today = bogotaDate(now);
  const r = rng(today);
  const pick = <T>(list: T[]) => list[Math.floor(r() * list.length)];
  const main = locationIds.get("chapinero")!;
  const areas = await client.diningArea.findMany({ where: { locationId: main } });
  await client.$transaction([
    client.reservation.deleteMany({ where: { isDemo: true } }),
    client.waitlistEntry.deleteMany({ where: { isDemo: true } }),
    client.order.deleteMany({ where: { isDemo: true } }),
  ]);

  const slots = ["08:00", "09:30", "12:30", "13:00", "13:30", "19:00", "19:30", "20:00", "20:30", "21:00"];
  const occasions = [null, null, null, "Cumpleaños", "Aniversario", "Negocios"];
  await client.reservation.createMany({
    data: slots.map((time, i) => {
      const startsAt = at(today, time);
      const past = startsAt < now;
      const status: ReservationStatus = past ? (i % 5 === 0 ? "NO_SHOW" : "COMPLETED") : i % 4 === 0 ? "PENDING" : "CONFIRMED";
      const name = DEMO_GUESTS[i % DEMO_GUESTS.length];
      return {
        code: `R${today.replace(/-/g, "").slice(2)}${String(i + 1).padStart(2, "0")}`,
        manageTokenHash: sha256(randomToken()),
        locationId: main,
        areaId: pick(areas).id,
        startsAt,
        partySize: 2 + Math.floor(r() * 5),
        name,
        email: `demo${i + 1}@example.com`,
        phone: `300555${String(1000 + i).slice(-4)}`,
        occasion: pick(occasions),
        status,
        isDemo: true,
      };
    }),
  });
  await client.waitlistEntry.createMany({
    data: [
      { locationId: main, desiredAt: at(today, "20:00"), partySize: 4, name: "Martín Gil", phone: "3005550101", isDemo: true },
      { locationId: main, desiredAt: at(today, "20:30"), partySize: 2, name: "Laura Suárez", phone: "3005550102", isDemo: true },
    ],
  });

  // Pedidos: hoy (varios estados) y los seis días anteriores (entregados) para la gráfica de ventas.
  const dishes = await client.dish.findMany({ where: { isDemo: true, category: { slug: { in: DEMO_ORDER_CATEGORIES } } } });
  const zone = await client.deliveryZone.findFirst({ where: { locationId: main } });
  const methods: PaymentMethod[] = ["WOMPI", "COD", "MERCADOPAGO", "PAYU"];
  let n = 0;
  const makeOrder = async (createdAt: Date, status: OrderStatus, type: OrderType) => {
    n++;
    const items = Array.from({ length: 1 + Math.floor(r() * 3) }, () => {
      const d = pick(dishes);
      const quantity = 1 + Math.floor(r() * 2);
      return { dishId: d.id, dishSlug: d.slug, name: d.name, image: d.image, unitPrice: d.price, quantity, total: d.price * quantity };
    });
    const subtotal = items.reduce((s, i) => s + i.total, 0);
    const deliveryFee = type === "DELIVERY" && zone && !(zone.freeFrom && subtotal >= zone.freeFrom) ? zone.fee : 0;
    const tip = Math.round((subtotal * 0.1) / 100) * 100;
    const name = pick(DEMO_GUESTS);
    const ymd = bogotaDate(createdAt).replace(/-/g, "");
    await client.order.create({
      data: {
        number: `CL-${ymd.slice(2)}-${String(n).padStart(3, "0")}`,
        accessTokenHash: sha256(randomToken()),
        type,
        locationId: main,
        name,
        email: `pedido${n}@example.com`,
        phone: "3005550199",
        line1: type === "DELIVERY" ? "Carrera 0 #00-00 (demo)" : null,
        neighborhood: type === "DELIVERY" ? "Chapinero Alto" : null,
        city: type === "DELIVERY" ? "Bogotá" : null,
        deliveryZoneId: type === "DELIVERY" ? zone?.id : null,
        subtotal,
        deliveryFee,
        tip,
        total: subtotal + deliveryFee + tip,
        status,
        paymentMethod: pick(methods),
        paymentStatus: status === "PENDING_PAYMENT" ? "PENDING" : status === "CANCELLED" ? "VOIDED" : "APPROVED",
        paymentReference: `DEMO-${ymd}-${n}-${randomToken(4)}`,
        isDemo: true,
        createdAt,
        items: { create: items },
        events: { create: [{ type: "status", status, message: "Pedido de demostración", createdAt }] },
      },
    });
  };
  const todayOrders: [string, OrderStatus, OrderType][] = [
    ["08:10", "DELIVERED", "PICKUP"],
    ["11:40", "DELIVERED", "DELIVERY"],
    ["12:15", "DELIVERED", "DELIVERY"],
    ["12:40", "DELIVERED", "PICKUP"],
    ["13:05", "CANCELLED", "DELIVERY"],
    ["13:20", "OUT_FOR_DELIVERY", "DELIVERY"],
    ["13:30", "READY", "PICKUP"],
    ["13:45", "PREPARING", "DELIVERY"],
    ["13:50", "RECEIVED", "DELIVERY"],
  ];
  for (const [time, status, type] of todayOrders) {
    const createdAt = at(today, time);
    // Si el seed corre antes de esa hora, el pedido queda unos minutos atrás: nunca hay pedidos «del futuro».
    await makeOrder(createdAt <= now ? createdAt : new Date(now.getTime() - 60_000 * (todayOrders.length - n)), status, type);
  }
  for (let d = 1; d <= 6; d++) {
    const count = 6 + Math.floor(r() * 8);
    for (let i = 0; i < count; i++) {
      await makeOrder(at(bogotaDate(now, -d), pick(["08:30", "12:30", "13:10", "19:40", "20:15"])), "DELIVERED", r() > 0.4 ? "DELIVERY" : "PICKUP");
    }
  }
}

/**
 * Pone al día solo la operación de ejemplo (reservas, lista de espera y pedidos demo), sin volver a crear
 * los platos, eventos o reseñas que se hayan borrado desde el panel. Lo usa el instalador de Windows cada día.
 */
export async function refreshDemoDay(client: PrismaClient = prisma, now = new Date()) {
  const main = await client.location.findUnique({ where: { slug: "chapinero" }, select: { id: true, isDemo: true, _count: { select: { areas: true } } } });
  const dishes = await client.dish.count({ where: { isDemo: true, category: { slug: { in: DEMO_ORDER_CATEGORIES } } } });
  if (!main?.isDemo || !main._count.areas || !dishes) return false;
  await seedToday(client, now, new Map([["chapinero", main.id]]));
  return true;
}

/** Borra el contenido demo. Lo que tiene historial real (pedidos o reservas de clientes) se conserva. */
export async function removeDemo(client: PrismaClient = prisma) {
  await client.$transaction([
    client.reservation.deleteMany({ where: { isDemo: true } }),
    client.waitlistEntry.deleteMany({ where: { isDemo: true } }),
    client.order.deleteMany({ where: { isDemo: true } }),
    client.review.deleteMany({ where: { isDemo: true } }),
    client.galleryImage.deleteMany({ where: { isDemo: true } }),
    client.teamMember.deleteMany({ where: { isDemo: true } }),
    client.coupon.deleteMany({ where: { isDemo: true } }),
    client.giftCard.deleteMany({ where: { isDemo: true } }),
    client.event.deleteMany({ where: { isDemo: true, registrations: { none: {} } } }),
    client.tastingMenu.deleteMany({ where: { isDemo: true } }),
    client.dish.deleteMany({ where: { isDemo: true } }),
    client.menuCategory.deleteMany({ where: { isDemo: true, dishes: { none: {} } } }),
  ]);
  const locations = await client.location.findMany({ where: { isDemo: true }, include: { _count: { select: { reservations: true, orders: true } } } });
  let kept = 0;
  for (const l of locations) {
    if (l._count.reservations || l._count.orders || l.isMain) {
      kept++;
      continue;
    }
    await client.location.delete({ where: { id: l.id } });
  }
  const settings = await client.restaurantSettings.findUnique({ where: { id: 1 } });
  console.log("Contenido demo eliminado.");
  if (kept) console.log(`Se conservaron ${kept} sedes demo (principal o con historial): edítalas desde el panel en /admin/sedes.`);
  if (settings?.isDemo) console.log("La configuración sigue con datos de demostración: cámbiala en /admin/configuracion.");
}

if (require.main === module) {
  (process.argv.includes("--remove-demo") ? removeDemo() : seed())
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
