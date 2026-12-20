import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Términos y condiciones", alternates: { canonical: "/legal/terminos" } };

export default function TermsPage() {
  return (
    <div className="container-x pt-8">
      <PageHeader eyebrow="Legal" title="Términos y condiciones" crumbs={[{ label: "Inicio", href: "/" }, { label: "Términos y condiciones" }]} />
      <div className="prose-legal mt-10 max-w-3xl">
        <p className="rounded border border-dashed border-steel-400 bg-white p-4 text-sm">Texto base para revisión legal antes de publicar la tienda.</p>
        <h2>1. Generalidades</h2>
        <p>Estos términos regulan el uso del sitio y la compra de productos ofrecidos por {SITE.legalName} (NIT {SITE.nit}). Al comprar aceptas estos términos y nuestra <Link href="/legal/privacidad" className="underline">política de privacidad</Link>. Aplica la Ley 1480 de 2011 (Estatuto del Consumidor) y el Decreto 1074 de 2015.</p>
        <h2>2. Productos y precios</h2>
        <ul>
          <li>Los precios están en pesos colombianos (COP) e incluyen IVA. El costo de envío se informa antes de pagar.</li>
          <li>Las fotografías son ilustrativas; los colores pueden variar levemente según la pantalla.</li>
          <li>La disponibilidad está sujeta al inventario al momento del pago. Si un producto se agota después de pagado, te ofreceremos un cambio o el reembolso total.</li>
        </ul>
        <h2>3. Proceso de compra</h2>
        <p>El contrato se perfecciona cuando el pago es aprobado por la pasarela o, en pago contra entrega, cuando confirmamos el pedido. Te enviaremos la confirmación al correo registrado. Los pedidos con pago en línea no completado en 60 minutos se cancelan automáticamente y el inventario se libera.</p>
        <h2>4. Pagos</h2>
        <p>Los pagos en línea se procesan a través de pasarelas autorizadas (Wompi, Mercado Pago o PayU). No almacenamos información financiera sensible. El pago contra entrega está sujeto a cobertura y a un monto máximo por pedido.</p>
        <h2>5. Envíos</h2>
        <p>Los tiempos de entrega son estimados en días hábiles y comienzan a contar desde la confirmación del pago. No incluyen zonas de difícil acceso, donde pueden ser mayores.</p>
        <h2>6. Cambios, retracto, reversión y garantía</h2>
        <p>Consulta la <Link href="/ayuda/cambios-y-devoluciones" className="underline">política de cambios y devoluciones</Link>, que incluye el derecho de retracto (art. 47) y la reversión del pago (art. 51) de la Ley 1480 de 2011.</p>
        <h2>7. Cupones</h2>
        <p>Los cupones tienen condiciones de vigencia, monto mínimo y número de usos. No son acumulables ni canjeables por dinero salvo que se indique lo contrario.</p>
        <h2>8. Cuentas de usuario</h2>
        <p>Eres responsable de la confidencialidad de tu contraseña. Podemos suspender cuentas usadas para fraude o en contra de estos términos.</p>
        <h2>9. Peticiones, quejas y reclamos</h2>
        <p>Escríbenos a {SITE.email} o desde la página de <Link href="/contacto" className="underline">contacto</Link>. También puedes acudir a la Superintendencia de Industria y Comercio (www.sic.gov.co).</p>
      </div>
    </div>
  );
}
