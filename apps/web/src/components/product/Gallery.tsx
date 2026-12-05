"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { cx } from "@/lib/format";
import { ChevronLeft, ChevronRight, CloseIcon, ZoomIcon } from "../icons";

type Img = { url: string; alt: string };

/** Galería con miniaturas, zoom al pasar el mouse y visor a pantalla completa. */
export function Gallery({ images, name }: { images: Img[]; name: string }) {
  const [i, setI] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [origin, setOrigin] = useState<string | null>(null);
  const img = images[i] ?? images[0];
  const go = (d: number) => setI((x) => (x + d + images.length) % images.length);

  useEffect(() => {
    if (!lightbox) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(false);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightbox]);

  if (!img) return <div className="aspect-[4/5] bg-bone" />;

  return (
    <div className="flex flex-col-reverse gap-3 lg:flex-row">
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto lg:w-20 lg:flex-col [scrollbar-width:none]">
          {images.map((m, k) => (
            <button key={m.url + k} onClick={() => setI(k)} aria-label={`Ver foto ${k + 1}`} className={cx("relative aspect-[4/5] w-16 shrink-0 overflow-hidden bg-bone transition-opacity lg:w-full", k === i ? "ring-1 ring-ink ring-offset-2" : "opacity-60 hover:opacity-100")}>
              <Image src={m.url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
      <div className="relative flex-1">
        <button
          type="button"
          className="group relative block aspect-[4/5] w-full cursor-zoom-in overflow-hidden bg-bone"
          onClick={() => setLightbox(true)}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
          }}
          onMouseLeave={() => setOrigin(null)}
          aria-label="Ampliar imagen"
        >
          <Image
            key={img.url}
            src={img.url}
            alt={img.alt || name}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 55vw"
            className="object-cover transition-transform duration-300 animate-fade-in"
            style={origin ? { transformOrigin: origin, transform: "scale(1.8)" } : undefined}
          />
          <span className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/85 backdrop-blur">
            <ZoomIcon className="h-5 w-5" />
          </span>
        </button>
        {images.length > 1 && (
          <>
            <button onClick={() => go(-1)} className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 backdrop-blur lg:hidden" aria-label="Foto anterior">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button onClick={() => go(1)} className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 backdrop-blur lg:hidden" aria-label="Foto siguiente">
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {lightbox && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/95 animate-fade-in" role="dialog" aria-modal="true" aria-label={`Fotos de ${name}`}>
          <button onClick={() => setLightbox(false)} className="absolute right-5 top-5 z-10 p-2 text-paper" aria-label="Cerrar">
            <CloseIcon className="h-7 w-7" />
          </button>
          <div className="relative h-[88vh] w-[92vw] max-w-[1100px]">
            <Image src={img.url.replace(/w=\d+&h=\d+/, "w=2000&h=2500")} alt={img.alt || name} fill sizes="92vw" className="object-contain" />
          </div>
          {images.length > 1 && (
            <>
              <button onClick={() => go(-1)} className="absolute left-4 top-1/2 -translate-y-1/2 p-3 text-paper" aria-label="Anterior">
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button onClick={() => go(1)} className="absolute right-4 top-1/2 -translate-y-1/2 p-3 text-paper" aria-label="Siguiente">
                <ChevronRight className="h-8 w-8" />
              </button>
              <p className="absolute bottom-5 text-xs tracking-[0.3em] text-steel-400">
                {i + 1} / {images.length}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
