import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Política de cambios y devoluciones", alternates: { canonical: "/ayuda/cambios-y-devoluciones" } };

export default function ReturnsPage() {
  return (
    <div className="container-x pt-8">
      <PageHeader eyebrow="Ayuda" title="Cambios y devoluciones" intro="Queremos que ames lo que compras. Si algo no te convence, lo resolvemos." crumbs={[{ label: "Inicio", href: "/" }, { label: "Cambios y devoluciones" }]} />
      <div className="prose-legal mt-10 max-w-3xl">
        <p className="rounded border border-dashed border-steel-400 bg-white p-4 text-sm">Texto base para revisión legal antes de publicar la tienda.</p>
        <h2>1. Cambios</h2>
        <ul>
          <li>Tienes 30 días calendario desde la entrega para solicitar un cambio de talla, color o referencia.</li>
          <li>La prenda debe estar sin uso, sin lavar, con etiquetas y en su empaque original.</li>
          <li>El primer cambio es gratis. Los siguientes tienen el costo del envío estándar.</li>
          <li>Por higiene no se aceptan cambios de ropa interior, vestidos de baño ni accesorios para el cabello, salvo por defectos de calidad.</li>
        </ul>
        <h2>2. Derecho de retracto</h2>
        <p>
          De acuerdo con el artículo 47 de la Ley 1480 de 2011 (Estatuto del Consumidor), en compras a distancia puedes retractarte dentro de los cinco (5) días hábiles siguientes a la entrega. Debes devolver el producto en las mismas condiciones en que lo recibiste. Los costos de transporte de la devolución corren por tu cuenta, y te reintegramos el dinero en un plazo máximo de treinta (30) días calendario.
        </p>
        <h2>3. Reversión del pago</h2>
        <p>
          Según el artículo 51 de la Ley 1480 de 2011, si pagaste con tarjeta de crédito, débito u otro instrumento de pago electrónico, puedes solicitar la reversión del pago dentro de los cinco (5) días hábiles siguientes a conocer la operación cuando hayas sido víctima de fraude, la operación no haya sido solicitada, el producto no se haya recibido, o no corresponda a lo solicitado o sea defectuoso. Debes presentar la queja ante nosotros y notificar al emisor del instrumento de pago.
        </p>
        <h2>4. Garantía</h2>
        <p>Todas nuestras prendas tienen garantía legal por defectos de fabricación. Si recibes un producto defectuoso, lo reparamos, cambiamos o te devolvemos el dinero, a tu elección, conforme a la ley.</p>
        <h2>5. ¿Cómo solicitarlo?</h2>
        <ul>
          <li>Escríbenos desde la <Link href="/contacto" className="underline">página de contacto</Link> o a {SITE.email} con tu número de pedido.</li>
          <li>Te enviaremos una guía de recogida o podrás llevar la prenda a nuestro showroom ({SITE.address}).</li>
          <li>Al recibirla y revisarla (máximo 5 días hábiles), despachamos el cambio o procesamos el reembolso por el mismo medio de pago.</li>
        </ul>
      </div>
    </div>
  );
}
