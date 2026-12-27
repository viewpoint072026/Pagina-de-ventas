import { LOCALE_TAGS, type Locale } from "../i18n/config.ts";
import { localizePath } from "../i18n/routes.ts";
import type { Shift } from "./hours.ts";
import { SITE_URL, type SiteData, type SiteLocation } from "./site.ts";

/** Datos estructurados schema.org del restaurante, sus sedes y la navegación (los de la carta están en menu-jsonld.ts). */

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const absolute = (path: string, lang: Locale) => `${SITE_URL}${localizePath(path, lang)}`;

/** Identificador estable de cada sede para enlazarla desde otros datos estructurados. */
export const restaurantId = (location: Pick<SiteLocation, "slug">) => `${SITE_URL}/#${location.slug}`;

/** Un bloque por horario distinto, con todos los días que lo comparten. */
function weeklyHours(location: SiteLocation) {
  const byShift = new Map<string, { shift: Shift; days: string[] }>();
  location.hours.forEach((shifts, day) => {
    for (const shift of shifts) {
      const key = `${shift.open}-${shift.close}`;
      const entry = byShift.get(key) ?? { shift, days: [] };
      entry.days.push(DAYS[day]);
      byShift.set(key, entry);
    }
  });
  return [...byShift.values()].map(({ shift, days }) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: days, opens: shift.open, closes: shift.close }));
}

/** Festivos y cierres. Google marca un día cerrado con apertura y cierre a las 00:00. */
function specialHours(location: SiteLocation) {
  return location.specialDays.map((d) => {
    const closed = d.closed || !d.open || !d.close;
    return {
      "@type": "OpeningHoursSpecification",
      validFrom: d.date,
      validThrough: d.date,
      opens: closed ? "00:00" : d.open,
      closes: closed ? "00:00" : d.close,
    };
  });
}

type Extra = { image?: string | null; priceRange?: string | null };

/**
 * Ficha `Restaurant` de una sede (guía de Google para negocios locales). No incluye la calificación
 * promedio: Google no admite que un negocio marque las reseñas que publica sobre sí mismo.
 */
export function restaurantJsonLd(site: SiteData, location: SiteLocation, lang: Locale, { image, priceRange }: Extra = {}) {
  const cuisines = (site.cuisine ?? "").split(",").map((c) => c.trim()).filter(Boolean);
  const special = specialHours(location);
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    "@id": restaurantId(location),
    name: site.locations.length > 1 ? location.name : site.name,
    ...(site.description && { description: site.description }),
    url: site.locations.length > 1 ? `${absolute("/sedes", lang)}#${location.slug}` : absolute("/", lang),
    ...(image && { image: [image] }),
    ...(site.logoUrl && { logo: site.logoUrl }),
    telephone: location.phone ?? site.phone,
    email: location.email ?? site.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: location.address,
      addressLocality: location.city,
      addressRegion: location.department,
      addressCountry: "CO",
    },
    ...(location.latitude != null && location.longitude != null && { geo: { "@type": "GeoCoordinates", latitude: location.latitude, longitude: location.longitude } }),
    openingHoursSpecification: weeklyHours(location),
    ...(special.length && { specialOpeningHoursSpecification: special }),
    ...(cuisines.length && { servesCuisine: cuisines }),
    ...(priceRange && { priceRange }),
    currenciesAccepted: "COP",
    menu: absolute("/menu", lang),
    acceptsReservations: site.modules.reservations ? absolute("/reservas", lang) : false,
    ...(site.social.length && { sameAs: site.social.map((s) => s.href) }),
  };
}

/** Nombre del sitio que muestra Google en los resultados (solo en el inicio). */
export function websiteJsonLd(site: SiteData, lang: Locale) {
  return { "@context": "https://schema.org", "@type": "WebSite", name: site.name, url: absolute("/", lang), inLanguage: LOCALE_TAGS[lang] };
}

/** Ruta de navegación: Inicio › Menú › Plato. `path` es la ruta interna en español. */
export function breadcrumbJsonLd(items: { name: string; path: string }[], lang: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((i, n) => ({ "@type": "ListItem", position: n + 1, name: i.name, item: absolute(i.path, lang) })),
  };
}

/** JSON seguro dentro de <script>: escapa «<» para que ningún texto cierre la etiqueta. */
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
