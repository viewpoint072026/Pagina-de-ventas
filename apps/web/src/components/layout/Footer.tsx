import Link from "next/link";
import { SITE } from "@/lib/site";
import { Logo } from "./Logo";
import { NewsletterForm } from "./Newsletter";

const COLS = [
  {
    title: "Tienda",
    links: [
      ["Mujer", "/tienda?genero=mujer"],
      ["Hombre", "/tienda?genero=hombre"],
      ["Unisex", "/tienda?genero=unisex"],
      ["Novedades", "/tienda?etiqueta=nuevo&orden=novedades"],
      ["Ofertas", "/tienda?etiqueta=oferta"],
      ["Colecciones", "/colecciones"],
    ],
  },
  {
    title: "Ayuda",
    links: [
      ["Preguntas frecuentes", "/ayuda/preguntas-frecuentes"],
      ["Envíos", "/ayuda/preguntas-frecuentes#envios"],
      ["Cambios y devoluciones", "/ayuda/cambios-y-devoluciones"],
      ["Guía de tallas", "/ayuda/preguntas-frecuentes#tallas"],
      ["Contacto", "/contacto"],
    ],
  },
  {
    title: "Mi cuenta",
    links: [
      ["Ingresar", "/ingresar"],
      ["Mis pedidos", "/cuenta/pedidos"],
      ["Direcciones", "/cuenta/direcciones"],
      ["Favoritos", "/favoritos"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Términos y condiciones", "/legal/terminos"],
      ["Política de privacidad", "/legal/privacidad"],
      ["Cambios y devoluciones", "/ayuda/cambios-y-devoluciones"],
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-24 bg-ink text-paper">
      <div className="container-x grid gap-12 py-16 lg:grid-cols-[1.3fr_2fr] lg:py-20">
        <div className="max-w-md">
          <Logo light />
          <p className="mt-6 text-2xl font-light leading-snug text-steel-300">Recibe lanzamientos y ventas privadas antes que nadie.</p>
          <div className="mt-6">
            <NewsletterForm dark />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-4">
          {COLS.map((c) => (
            <div key={c.title}>
              <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-steel-500">{c.title}</p>
              <ul className="space-y-3">
                {c.links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="link-underline text-sm text-steel-300 hover:text-paper">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="metal-line opacity-30" />
      <div className="container-x grid gap-6 py-10 text-xs text-steel-500 md:grid-cols-3">
        <div className="space-y-1.5">
          <p className="text-steel-300">{SITE.legalName}</p>
          <p>NIT {SITE.nit}</p>
          <p>{SITE.address}</p>
        </div>
        <div className="space-y-1.5">
          <p>
            Atención: <a className="hover:text-paper" href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </p>
          <p>
            WhatsApp: <a className="hover:text-paper" href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer">+{SITE.whatsapp.replace(/^57/, "57 ")}</a>
          </p>
          <p>{SITE.hours}</p>
        </div>
        <div className="space-y-3 md:text-right">
          <p className="text-[10px] uppercase tracking-[0.2em]">Pagos seguros</p>
          <div className="flex flex-wrap gap-2 md:justify-end">
            {["Wompi", "Mercado Pago", "PayU", "PSE", "Contra entrega"].map((p) => (
              <span key={p} className="border border-steel-500/40 px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-steel-300">
                {p}
              </span>
            ))}
          </div>
          <p>
            <a href="https://www.sic.gov.co" target="_blank" rel="noopener noreferrer" className="hover:text-paper">Superintendencia de Industria y Comercio</a>
          </p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-2 py-6 text-[11px] text-steel-500 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {SITE.name}. Todos los derechos reservados.</p>
          <p>Catálogo de demostración: productos, marcas y precios ficticios.</p>
        </div>
      </div>
    </footer>
  );
}
