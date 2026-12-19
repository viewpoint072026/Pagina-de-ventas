import { cx } from "@/lib/format";

/** Encabezado de sección: antetítulo, título y texto opcional. */
export function SectionHeader({ eyebrow, title, lead, align = "left", className }: { eyebrow?: string; title: string; lead?: string; align?: "left" | "center"; className?: string }) {
  return (
    <div className={cx("mb-10 max-w-2xl lg:mb-14", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <h2 className="h-display text-3xl sm:text-4xl lg:text-5xl">{title}</h2>
      {lead && <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">{lead}</p>}
    </div>
  );
}

/** Encabezado de página interna. */
export function PageHeader({ eyebrow, title, lead }: { eyebrow?: string; title: string; lead?: string }) {
  return (
    <div className="border-b border-line bg-surface-2/60">
      <div className="container-x py-14 lg:py-20">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1 className="h-display max-w-3xl text-4xl sm:text-5xl lg:text-6xl">{title}</h1>
        {lead && <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">{lead}</p>}
      </div>
    </div>
  );
}
