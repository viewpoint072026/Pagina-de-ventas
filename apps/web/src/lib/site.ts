export const SITE = {
  name: process.env.NEXT_PUBLIC_STORE_NAME ?? "NOVA ATELIER",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  tagline: "Moda contemporánea diseñada en Colombia",
  description: "Tienda de moda premium: camisetas, jeans, chaquetas, calzado y accesorios para hombre y mujer. Envíos a toda Colombia y pagos seguros.",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hola@tienda.example.co",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "573001234567",
  address: "Cra. 11 #93-07, Bogotá, Colombia",
  hours: "Lunes a sábado, 9:00 a. m. – 7:00 p. m.",
  // Datos legales: reemplazar por los de la empresa antes de publicar.
  legalName: "NOVA ATELIER S.A.S. (datos de demostración)",
  nit: "900.000.000-0",
};

export const NAV = [
  { label: "Novedades", href: "/tienda?etiqueta=nuevo&orden=novedades" },
  { label: "Mujer", href: "/tienda?genero=mujer" },
  { label: "Hombre", href: "/tienda?genero=hombre" },
  { label: "Unisex", href: "/tienda?genero=unisex" },
  { label: "Colecciones", href: "/colecciones" },
  { label: "Ofertas", href: "/tienda?etiqueta=oferta" },
];

export const MEGA_CATEGORIES = [
  { slug: "camisetas", name: "Camisetas" },
  { slug: "camisas", name: "Camisas" },
  { slug: "pantalones", name: "Pantalones" },
  { slug: "jeans", name: "Jeans" },
  { slug: "chaquetas", name: "Chaquetas" },
  { slug: "sudaderas", name: "Sudaderas" },
  { slug: "calzado", name: "Calzado" },
  { slug: "accesorios", name: "Accesorios" },
];

export const DEPARTMENTS = [
  "Amazonas", "Antioquia", "Arauca", "Atlántico", "Bogotá D.C.", "Bolívar", "Boyacá", "Caldas", "Caquetá", "Casanare", "Cauca", "Cesar", "Chocó",
  "Córdoba", "Cundinamarca", "Guainía", "Guaviare", "Huila", "La Guajira", "Magdalena", "Meta", "Nariño", "Norte de Santander", "Putumayo",
  "Quindío", "Risaralda", "San Andrés y Providencia", "Santander", "Sucre", "Tolima", "Valle del Cauca", "Vaupés", "Vichada",
];

export const DOCUMENT_TYPES = [
  { value: "CC", label: "Cédula de ciudadanía" },
  { value: "CE", label: "Cédula de extranjería" },
  { value: "NIT", label: "NIT" },
  { value: "PP", label: "Pasaporte" },
  { value: "TI", label: "Tarjeta de identidad" },
];

export const SORT_OPTIONS = [
  { value: "relevancia", label: "Relevancia" },
  { value: "popularidad", label: "Más vendidos" },
  { value: "novedades", label: "Novedades" },
  { value: "precio-asc", label: "Precio: menor a mayor" },
  { value: "precio-desc", label: "Precio: mayor a menor" },
  { value: "valoracion", label: "Mejor valorados" },
];
