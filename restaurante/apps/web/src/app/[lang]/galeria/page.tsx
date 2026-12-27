import type { Metadata } from "next";
import { GalleryGrid } from "@/components/content/GalleryGrid";
import { PageHeader } from "@/components/ui/Section";
import { resolveLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getGallery } from "@/lib/content";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/galeria", title: t.gallery.title, description: t.gallery.lead });
}

/** Galería con filtros (comida, lugar, eventos) y visor a pantalla completa. Las fotos se suben en /admin/galeria. */
export default async function GalleryPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const images = await getGallery(lang);
  return (
    <>
      <PageHeader title={t.gallery.title} lead={t.gallery.lead} />
      <div className="container-x section-y">
        <GalleryGrid images={images} />
      </div>
    </>
  );
}
