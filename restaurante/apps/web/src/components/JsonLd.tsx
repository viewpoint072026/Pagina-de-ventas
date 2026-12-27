import { jsonLdString } from "@/lib/jsonld";

/** Datos estructurados para buscadores. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}
