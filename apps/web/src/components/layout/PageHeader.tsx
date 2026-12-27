import { Breadcrumbs } from "./Section";

export function PageHeader({ eyebrow, title, intro, crumbs }: { eyebrow: string; title: string; intro?: string; crumbs: { label: string; href?: string }[] }) {
  return (
    <div className="border-b border-line pb-10">
      <Breadcrumbs items={crumbs} />
      <p className="eyebrow mt-8">{eyebrow}</p>
      <h1 className="mt-2 text-4xl font-light tracking-tight sm:text-5xl">{title}</h1>
      {intro && <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-mute">{intro}</p>}
    </div>
  );
}
