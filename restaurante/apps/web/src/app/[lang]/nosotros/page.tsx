import type { Metadata } from "next";
import Image from "next/image";
import { ActionButtons } from "@/components/layout/ActionButtons";
import { FlameIcon, LeafIcon, StarIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui/Section";
import { resolveLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getTeam } from "@/lib/content";
import { DEMO_IMAGES } from "@/lib/images";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/nosotros", title: t.about.title, description: t.about.lead });
}

const VALUE_ICONS = [LeafIcon, FlameIcon, StarIcon];

/** Nosotros: historia, valores, equipo (desde el panel), proveedores locales y prensa. */
export default async function AboutPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const team = await getTeam(lang);
  const a = t.about;
  return (
    <>
      <PageHeader eyebrow={t.meta.tagline} title={a.title} lead={a.lead} />

      <section className="section-y">
        <div className="container-x grid items-start gap-10 lg:grid-cols-2 lg:gap-20">
          <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-surface-2 lg:sticky lg:top-28 lg:aspect-[4/5]">
            <Image src={DEMO_IMAGES.interior} alt="" fill priority fetchPriority="high" sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          </div>
          <div>
            <p className="eyebrow mb-3">{a.storyEyebrow}</p>
            <h2 className="h-display text-4xl sm:text-5xl">{a.storyTitle}</h2>
            <div className="mt-6 space-y-5 text-lg leading-relaxed text-fg/85">
              {a.story.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
            </div>
            <ul className="mt-10 grid gap-6 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {a.values.map((v, i) => {
                const Icon = VALUE_ICONS[i % VALUE_ICONS.length];
                return (
                  <li key={v.title}>
                    <Icon className="h-7 w-7 text-primary" />
                    <h3 className="mt-3 font-semibold">{v.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{v.text}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {team.length > 0 && (
        <section className="section-y bg-surface-2/60">
          <div className="container-x">
            <SectionHeader eyebrow={a.teamEyebrow} title={a.teamTitle} />
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {team.map((m) => (
                <article key={m.id}>
                  <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-surface-2">
                    {m.photo && <Image src={m.photo} alt={m.name} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />}
                  </div>
                  <h3 className="h-display mt-5 text-2xl">{m.name}</h3>
                  <p className="text-sm font-semibold tracking-wide text-primary uppercase">{m.role}</p>
                  <p className="mt-3 leading-relaxed text-muted">{m.bio}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section-y">
        <div className="container-x">
          <SectionHeader eyebrow={a.suppliersEyebrow} title={a.suppliersTitle} />
          <ul className="grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {a.suppliers.map((s) => (
              <li key={s.name} className="bg-surface p-6">
                <p className="text-sm font-semibold tracking-wide text-primary uppercase">{s.product}</p>
                <p className="mt-2 font-semibold">{s.name}</p>
                <p className="text-sm text-muted">{s.place}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section-y bg-inverse text-on-inverse">
        <div className="container-x">
          <p className="eyebrow mb-3 !text-highlight">{a.pressEyebrow}</p>
          <h2 className="h-display text-3xl sm:text-4xl">{a.pressTitle}</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {a.press.map((p) => (
              <figure key={p.outlet} className="border-t border-on-inverse/20 pt-6">
                <blockquote className="h-display text-2xl leading-snug">«{p.quote}»</blockquote>
                <figcaption className="mt-4 text-sm text-inverse-muted">
                  {p.outlet} · {p.year}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="section-y">
        <div className="container-x text-center">
          <h2 className="h-display text-4xl">{a.ctaTitle}</h2>
          <p className="mx-auto mt-4 max-w-xl leading-relaxed text-muted">{a.ctaText}</p>
          <ActionButtons size="lg" className="mt-8 justify-center" />
        </div>
      </section>
    </>
  );
}
