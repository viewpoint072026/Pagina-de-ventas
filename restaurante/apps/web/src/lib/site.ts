import type { Dictionary } from "@/i18n/dictionaries";
import type { WeeklyHours } from "./hours";

/**
 * Datos del restaurante. En la tarea 2 pasan a la base de datos y se editan desde el panel;
 * mientras tanto salen de variables de entorno con valores de demostración.
 */
export const SITE = {
  name: process.env.NEXT_PUBLIC_RESTAURANT_NAME ?? "Casa Leña",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001").replace(/\/$/, ""),
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hola@casalena.example.co",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "573001234567",
  phone: process.env.NEXT_PUBLIC_PHONE ?? "+57 601 555 0123",
  // Dirección y datos legales de demostración: reemplazar antes de publicar.
  address: { street: "Calle 00 #0-00", area: "Chapinero", city: "Bogotá", country: "Colombia" },
  mapsUrl: "https://www.openstreetmap.org/?mlat=4.6486&mlon=-74.0628#map=17/4.6486/-74.0628",
  legalName: "CASA LEÑA S.A.S. (datos de demostración)",
  nit: "900.000.000-0",
  hours: [
    { open: "08:00", close: "17:00" }, // domingo · brunch
    { open: "07:00", close: "22:00" },
    { open: "07:00", close: "22:00" },
    { open: "07:00", close: "22:00" },
    { open: "07:00", close: "22:00" },
    { open: "07:00", close: "23:00" },
    { open: "07:00", close: "23:00" },
  ] satisfies WeeklyHours as WeeklyHours,
  social: [
    { key: "instagram", label: "Instagram", href: process.env.NEXT_PUBLIC_INSTAGRAM },
    { key: "facebook", label: "Facebook", href: process.env.NEXT_PUBLIC_FACEBOOK },
    { key: "tiktok", label: "TikTok", href: process.env.NEXT_PUBLIC_TIKTOK },
  ].filter((s): s is { key: "instagram" | "facebook" | "tiktok"; label: string; href: string } => Boolean(s.href)),
};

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
