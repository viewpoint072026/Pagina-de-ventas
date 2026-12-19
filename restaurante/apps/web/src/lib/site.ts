import type { Dictionary } from "@/i18n/dictionaries";
import type { SpecialDay, WeeklyHours } from "./hours";
import { isTheme, type ThemeKey } from "./themes";

/** URL pública del sitio (SEO, sitemap, enlaces canónicos). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001").replace(/\/$/, "");

export type SiteLocation = {
  slug: string;
  name: string;
  address: string;
  neighborhood: string | null;
  city: string;
  department: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  directions: string | null;
  parking: string | null;
  isMain: boolean;
  hours: WeeklyHours;
  specialDays: SpecialDay[];
};

/**
 * Datos del restaurante que se editan en el panel (/admin/configuracion y /admin/sedes).
 * La API los entrega ya traducidos al idioma de la página (GET /site?lang=…).
 */
export type SiteData = {
  name: string;
  tagline: string;
  description: string;
  type: "CASUAL" | "GOURMET" | "RAPIDA" | "CAFE";
  theme: ThemeKey;
  logoUrl: string | null;
  email: string;
  phone: string;
  whatsapp: string;
  social: { key: "instagram" | "facebook" | "tiktok"; label: string; href: string }[];
  googleReviewsUrl: string | null;
  legalName: string;
  nit: string;
  modules: { reservations: boolean; delivery: boolean; pickup: boolean; events: boolean; giftCards: boolean };
  suggestedTipPercent: number;
  isDemo: boolean;
  locations: SiteLocation[];
};

const envTheme = process.env.NEXT_PUBLIC_RESTAURANT_THEME;

/**
 * Respaldo cuando la API no responde (p. ej. al compilar sin base de datos): los datos de
 * demostración de Casa Leña. En cuanto la API vuelve, el sitio se actualiza solo (ISR).
 */
export const FALLBACK_SITE: SiteData = {
  name: process.env.NEXT_PUBLIC_RESTAURANT_NAME ?? "Casa Leña",
  tagline: "Cocina de fuego, café y barra",
  description: "",
  type: "CASUAL",
  theme: isTheme(envTheme) ? envTheme : "casual",
  logoUrl: null,
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hola@casalena.example.co",
  phone: process.env.NEXT_PUBLIC_PHONE ?? "+57 601 555 0123",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "573001234567",
  social: [],
  googleReviewsUrl: null,
  legalName: "CASA LEÑA S.A.S. (datos de demostración)",
  nit: "900.000.000-0",
  modules: { reservations: true, delivery: true, pickup: true, events: true, giftCards: true },
  suggestedTipPercent: 10,
  isDemo: true,
  locations: [
    {
      slug: "chapinero",
      name: "Casa Leña Chapinero",
      address: "Calle 00 #0-00",
      neighborhood: "Chapinero",
      city: "Bogotá",
      department: "Bogotá D.C.",
      latitude: 4.6486,
      longitude: -74.0628,
      phone: null,
      whatsapp: null,
      email: null,
      directions: null,
      parking: null,
      isMain: true,
      hours: [
        [{ open: "08:00", close: "17:00" }], // domingo · brunch
        [{ open: "07:00", close: "22:00" }],
        [{ open: "07:00", close: "22:00" }],
        [{ open: "07:00", close: "22:00" }],
        [{ open: "07:00", close: "22:00" }],
        [{ open: "07:00", close: "23:00" }],
        [{ open: "07:00", close: "23:00" }],
      ],
      specialDays: [],
    },
  ],
};

/** Sede principal (la primera que entrega la API). */
export const mainLocation = (site: SiteData): SiteLocation => site.locations.find((l) => l.isMain) ?? site.locations[0] ?? FALLBACK_SITE.locations[0];

/** Enlace a OpenStreetMap con el punto de la sede (sin llave de API). */
export function mapsHref(l: SiteLocation): string {
  if (l.latitude == null || l.longitude == null) {
    return `https://www.openstreetmap.org/search?query=${encodeURIComponent(`${l.address}, ${l.city}`)}`;
  }
  return `https://www.openstreetmap.org/?mlat=${l.latitude}&mlon=${l.longitude}#map=17/${l.latitude}/${l.longitude}`;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export const whatsappHref = (number: string, message: string) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

/** Navegación principal y del pie. `path` es la ruta interna en español; se traduce con localizePath. */
export const NAV_MAIN = [
  { key: "menu", path: "/menu" },
  { key: "reservations", path: "/reservas" },
  { key: "order", path: "/pedidos" },
  { key: "events", path: "/eventos" },
  { key: "about", path: "/nosotros" },
  { key: "gallery", path: "/galeria" },
  { key: "contact", path: "/contacto" },
] as const;

export const NAV_FOOTER = {
  explore: [
    { key: "menu", path: "/menu" },
    { key: "events", path: "/eventos" },
    { key: "privateEvents", path: "/eventos-privados" },
    { key: "gallery", path: "/galeria" },
    { key: "reviews", path: "/resenas" },
    { key: "locations", path: "/sedes" },
  ],
  help: [
    { key: "reservations", path: "/reservas" },
    { key: "order", path: "/pedidos" },
    { key: "giftCards", path: "/tarjetas-regalo" },
    { key: "faq", path: "/preguntas-frecuentes" },
    { key: "contact", path: "/contacto" },
    { key: "account", path: "/cuenta" },
  ],
  legal: [
    { key: "terms", path: "/legal/terminos" },
    { key: "privacy", path: "/legal/privacidad" },
    { key: "habeasData", path: "/legal/habeas-data" },
  ],
} as const;

/** Secciones que llegan en las próximas tareas: mientras tanto muestran «Próximamente» en lugar de un 404. */
export const UPCOMING_SECTIONS: { path: string; navKey: keyof Dictionary["nav"] }[] = [
  { path: "/menu", navKey: "menu" },
  { path: "/reservas", navKey: "reservations" },
  { path: "/pedidos", navKey: "order" },
  { path: "/eventos", navKey: "events" },
  { path: "/eventos-privados", navKey: "privateEvents" },
  { path: "/nosotros", navKey: "about" },
  { path: "/galeria", navKey: "gallery" },
  { path: "/resenas", navKey: "reviews" },
  { path: "/sedes", navKey: "locations" },
  { path: "/contacto", navKey: "contact" },
  { path: "/tarjetas-regalo", navKey: "giftCards" },
  { path: "/preguntas-frecuentes", navKey: "faq" },
  { path: "/cuenta", navKey: "account" },
  { path: "/ingresar", navKey: "signIn" },
  { path: "/legal/terminos", navKey: "terms" },
  { path: "/legal/privacidad", navKey: "privacy" },
  { path: "/legal/habeas-data", navKey: "habeasData" },
];
