import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Política de privacidad", alternates: { canonical: "/legal/privacidad" } };

export default function PrivacyPage() {
  return (
    <div className="container-x pt-8">
      <PageHeader eyebrow="Legal" title="Política de tratamiento de datos personales" crumbs={[{ label: "Inicio", href: "/" }, { label: "Privacidad" }]} />
      <div className="prose-legal mt-10 max-w-3xl">
        <p className="rounded border border-dashed border-steel-400 bg-white p-4 text-sm">Texto base para revisión legal antes de publicar la tienda. Reemplaza los datos de la empresa marcados como demostración.</p>
        <h2>1. Responsable del tratamiento</h2>
        <p>{SITE.legalName}, NIT {SITE.nit}, domicilio {SITE.address}, correo {SITE.email}.</p>
        <h2>2. Marco legal</h2>
        <p>Esta política se rige por la Ley Estatutaria 1581 de 2012, el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015) y demás normas sobre protección de datos personales en Colombia.</p>
        <h2>3. Datos que recolectamos</h2>
        <ul>
          <li>Identificación y contacto: nombre, documento (opcional), correo, celular.</li>
          <li>Entrega: direcciones, ciudad y departamento.</li>
          <li>Compra: productos, valores, método de pago elegido y estado del pago. <strong>No recolectamos ni almacenamos datos de tarjetas</strong>: los procesa directamente la pasarela de pago.</li>
          <li>Navegación: datos técnicos necesarios para el funcionamiento y la seguridad del sitio.</li>
        </ul>
        <h2>4. Finalidades</h2>
        <ul>
          <li>Gestionar pedidos, pagos, envíos, cambios, devoluciones y garantías.</li>
          <li>Administrar tu cuenta y atender peticiones, quejas y reclamos.</li>
          <li>Emitir facturas y cumplir obligaciones legales y tributarias.</li>
          <li>Enviar novedades y ofertas solo si lo autorizas; puedes retirar la autorización en cualquier momento.</li>
          <li>Prevenir fraude y proteger la seguridad de la plataforma.</li>
        </ul>
        <h2>5. Derechos del titular</h2>
        <p>Puedes conocer, actualizar, rectificar y suprimir tus datos, solicitar prueba de la autorización, ser informado del uso dado a tus datos, revocar la autorización y presentar quejas ante la Superintendencia de Industria y Comercio.</p>
        <h2>6. Procedimiento</h2>
        <p>Escribe a {SITE.email}. Atendemos consultas en máximo diez (10) días hábiles y reclamos en máximo quince (15) días hábiles, de acuerdo con los artículos 14 y 15 de la Ley 1581 de 2012.</p>
        <h2>7. Encargados y transferencias</h2>
        <p>Compartimos los datos estrictamente necesarios con transportadoras, pasarelas de pago (Wompi, Mercado Pago, PayU), proveedores de correo y de alojamiento, que actúan como encargados bajo acuerdos de confidencialidad.</p>
        <h2>8. Seguridad</h2>
        <p>Usamos cifrado en tránsito (HTTPS), contraseñas protegidas con algoritmos de hash robustos, sesiones con caducidad y controles de acceso por rol.</p>
        <h2>9. Vigencia</h2>
        <p>Esta política rige desde su publicación. Los datos se conservan mientras sean necesarios para las finalidades descritas y las obligaciones legales.</p>
      </div>
    </div>
  );
}
