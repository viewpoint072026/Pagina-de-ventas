import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Preguntas frecuentes", description: "Envíos, pagos, tallas, cambios y devoluciones.", alternates: { canonical: "/ayuda/preguntas-frecuentes" } };

const SECTIONS: { id: string; title: string; items: [string, string][] }[] = [
  {
    id: "pedidos",
    title: "Pedidos y pagos",
    items: [
      ["¿Qué métodos de pago aceptan?", "Tarjetas de crédito y débito, PSE, Nequi, Bancolombia y otros medios a través de Wompi, Mercado Pago o PayU, según los habilitados en el checkout. También ofrecemos pago contra entrega en efectivo o datáfono para pedidos hasta $1.500.000."],
      ["¿Es seguro pagar en la tienda?", "Sí. El pago se procesa en la página segura de la pasarela; nosotros nunca vemos ni guardamos los datos de tu tarjeta. Las pasarelas cumplen el estándar PCI DSS."],
      ["¿Puedo comprar sin crear una cuenta?", "Sí, puedes comprar como invitado. Con una cuenta guardas direcciones, favoritos y ves el historial de tus pedidos."],
      ["Mi pago fue rechazado, ¿qué hago?", "Desde la página del pedido puedes intentar de nuevo mientras siga reservado (60 minutos). Si el problema persiste, prueba otro medio de pago o comunícate con tu banco."],
      ["¿Emiten factura electrónica?", "Sí. Enviamos la factura electrónica al correo registrado en la compra. Si la necesitas a nombre de una empresa, escríbenos con el NIT antes del despacho."],
    ],
  },
  {
    id: "envios",
    title: "Envíos",
    items: [
      ["¿Cuánto cuesta el envío?", "El envío estándar cuesta $12.900 y es gratis en compras desde $250.000. El envío express cuesta $24.900. Recoger en el showroom no tiene costo."],
      ["¿Cuánto tarda en llegar?", "Despachamos en 24 horas hábiles. El estándar tarda de 3 a 5 días hábiles a todo el país y el express de 1 a 2 días hábiles en ciudades principales (Bogotá, Medellín, Cali, Barranquilla, Bucaramanga, Cartagena y Pereira)."],
      ["¿Cómo hago seguimiento?", "Cuando despachemos te enviaremos el número de guía por correo. También lo verás en Mi cuenta › Mis pedidos."],
    ],
  },
  {
    id: "tallas",
    title: "Guía de tallas",
    items: [
      ["¿Cómo elijo mi talla?", "Mide tu pecho, cintura y cadera con una cinta métrica y compáralos con la tabla. Si estás entre dos tallas, elige la mayor para un ajuste relajado o la menor para un ajuste más ceñido. Las prendas oversize lo indican en su descripción."],
      ["¿Y si no me queda?", "El primer cambio de talla es gratis durante 30 días. Solicítalo desde la página de contacto con tu número de pedido."],
    ],
  },
  {
    id: "cambios",
    title: "Cambios y devoluciones",
    items: [
      ["¿Cuánto tiempo tengo para un cambio?", "30 días calendario desde la entrega, con la prenda sin uso, sin lavar y con etiquetas."],
      ["¿Qué es el derecho de retracto?", "Por ser una compra a distancia, puedes retractarte dentro de los 5 días hábiles siguientes a la entrega (Ley 1480 de 2011, art. 47) y te devolvemos el dinero en máximo 30 días calendario."],
    ],
  },
];

const SIZES = [
  ["XS", "82–86", "64–68", "88–92"],
  ["S", "87–92", "69–74", "93–98"],
  ["M", "93–98", "75–80", "99–104"],
  ["L", "99–105", "81–88", "105–110"],
  ["XL", "106–112", "89–96", "111–116"],
  ["XXL", "113–120", "97–104", "117–124"],
];

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: SECTIONS.flatMap((s) => s.items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } }))),
  };
  return (
    <div className="container-x pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHeader eyebrow="Ayuda" title="Preguntas frecuentes" intro="Todo lo que necesitas saber sobre pedidos, envíos, tallas y cambios." crumbs={[{ label: "Inicio", href: "/" }, { label: "Preguntas frecuentes" }]} />
      <div className="mt-12 grid gap-12 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block">
          <ul className="sticky top-28 space-y-3 text-sm">
            {SECTIONS.map((s) => (
              <li key={s.id}><a href={`#${s.id}`} className="link-underline">{s.title}</a></li>
            ))}
          </ul>
        </nav>
        <div className="space-y-16">
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-28">
              <h2 className="mb-6 text-2xl font-semibold tracking-tight">{s.title}</h2>
              <div className="border-t border-line">
                {s.items.map(([q, a]) => (
                  <details key={q} className="group border-b border-line">
                    <summary className="flex cursor-pointer list-none items-center justify-between py-5 text-[15px] font-medium">
                      {q}
                      <span className="text-xl font-light transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="pb-6 text-sm leading-relaxed text-ink/75">{a}</p>
                  </details>
                ))}
              </div>
              {s.id === "tallas" && (
                <div className="mt-8 overflow-x-auto">
                  <table className="w-full min-w-[480px] border border-line bg-white text-sm">
                    <caption className="pb-3 text-left text-xs text-mute">Medidas del cuerpo en centímetros (prendas superiores e inferiores).</caption>
                    <thead className="bg-ink text-paper">
                      <tr>{["Talla", "Pecho", "Cintura", "Cadera"].map((h) => <th key={h} className="px-4 py-3 text-left text-[11px] uppercase tracking-[0.16em]">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {SIZES.map((r) => (
                        <tr key={r[0]} className="border-t border-line">{r.map((c, i) => <td key={i} className={`px-4 py-3 ${i === 0 ? "font-semibold" : ""}`}>{c}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-xs text-mute">Jeans y pantalones de hombre: talla = cintura en pulgadas (28–36). Mujer: tallas colombianas 6–14. Calzado: talla colombiana (35–43).</p>
                </div>
              )}
            </section>
          ))}
          <div className="border border-line bg-white p-8">
            <p className="font-semibold">¿No encontraste tu respuesta?</p>
            <p className="mt-2 text-sm text-mute">Escríbenos a {SITE.email} o por WhatsApp. {SITE.hours}.</p>
            <Link href="/contacto" className="btn-primary mt-5">Contactar</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
