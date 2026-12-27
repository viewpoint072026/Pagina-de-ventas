"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import type { GalleryImage } from "@/lib/content";
import { cx } from "@/lib/format";
import { ChevronRight, CloseIcon } from "../icons";

const CATEGORIES = ["COMIDA", "LUGAR", "EVENTOS"] as const;

/**
 * Galería con filtros por categoría y visor a pantalla completa (<dialog> nativo: atrapa el foco,
 * cierra con Escape). Flechas del teclado y gestos de deslizar para pasar de foto.
 */
export function GalleryGrid({ images, filters = true, limit }: { images: GalleryImage[]; filters?: boolean; limit?: number }) {
  const { t } = useI18n();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number] | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);

  const visible = images.filter((g) => !category || g.category === category).slice(0, limit);
  const present = CATEGORIES.filter((c) => images.some((g) => g.category === c));

  const go = useCallback((delta: number) => setIndex((i) => (i == null ? i : (i + delta + visible.length) % visible.length)), [visible.length]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (index != null && !d.open) d.showModal();
    if (index == null && d.open) d.close();
  }, [index]);

  if (!images.length) return <p className="text-muted">{t.gallery.empty}</p>;
  const current = index != null ? visible[index] : null;

  return (
    <>
      {filters && present.length > 1 && (
        <div role="group" aria-label={t.gallery.filterLabel} className="mb-8 flex flex-wrap gap-2">
          {[null, ...present].map((c) => (
            <button key={c ?? "all"} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={cx("btn-sm", category === c ? "btn-primary" : "btn-outline")}>
              {c ? t.gallery.categories[c] : t.gallery.all}
            </button>
          ))}
        </div>
      )}

      <ul className="columns-2 gap-3 sm:gap-4 lg:columns-3 [&>li]:mb-3 sm:[&>li]:mb-4">
        {visible.map((g, i) => (
          <li key={g.id} className="break-inside-avoid">
            <button type="button" onClick={() => setIndex(i)} className="group relative block w-full overflow-hidden rounded-card bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <Image src={g.url} alt={fill(t.gallery.open, { alt: g.alt })} width={800} height={i % 3 === 1 ? 1000 : 640} sizes="(min-width: 1024px) 33vw, 50vw" className="h-auto w-full object-cover transition-transform duration-700 group-hover:scale-105" />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-carbon/80 to-transparent p-3 text-left text-sm text-crema opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{g.alt}</span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        aria-label={t.gallery.viewer}
        onClose={() => setIndex(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        onClick={(e) => e.target === e.currentTarget && setIndex(null)}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current == null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-carbon/95 p-0 text-crema backdrop:bg-carbon/80"
      >
        {current && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between px-4 py-3 text-sm">
              <span aria-live="polite">{fill(t.gallery.counter, { n: String(index! + 1), total: String(visible.length) })}</span>
              <button type="button" autoFocus onClick={() => setIndex(null)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10" aria-label={t.gallery.close}>
                <CloseIcon className="h-6 w-6" />
              </button>
            </div>
            <figure className="relative flex min-h-0 flex-1 flex-col items-center justify-center px-4 pb-6">
              <div className="relative h-full w-full">
                <Image key={current.id} src={current.url.replace(/w=\d+/, "w=1800").replace(/h=\d+/, "h=1350")} alt={current.alt} fill sizes="100vw" className="object-contain" />
              </div>
              <figcaption className="mt-3 text-center text-[15px]">{current.alt}</figcaption>
            </figure>
            {visible.length > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} aria-label={t.gallery.prev} className="absolute top-1/2 left-2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-carbon/60 hover:bg-carbon sm:left-6">
                  <ChevronRight className="h-6 w-6 rotate-180" />
                </button>
                <button type="button" onClick={() => go(1)} aria-label={t.gallery.next} className="absolute top-1/2 right-2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-carbon/60 hover:bg-carbon sm:right-6">
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
