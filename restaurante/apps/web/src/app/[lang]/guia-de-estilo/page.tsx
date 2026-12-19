import type { Metadata } from "next";
import Image from "next/image";
import { ArrowRight, CalendarIcon } from "@/components/icons";
import { DishTag, type DishTagKey } from "@/components/ui/DishTag";
import { PageHeader } from "@/components/ui/Section";
import { ThemePreview } from "@/components/ui/ThemePreview";
import { alternates, resolveLocale } from "@/i18n/server";
import { DEMO_IMAGES } from "@/lib/images";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return { title: t.styleGuide.title, robots: { index: false }, alternates: alternates("/guia-de-estilo", lang) };
}

const SWATCHES = [
  ["bg", "bg-bg"],
  ["surface", "bg-surface"],
  ["surface-2", "bg-surface-2"],
  ["fg", "bg-fg"],
  ["muted", "bg-muted"],
  ["line", "bg-line"],
  ["primary", "bg-primary"],
  ["accent", "bg-accent"],
  ["highlight", "bg-highlight"],
  ["inverse", "bg-inverse"],
  ["ok", "bg-ok"],
  ["danger", "bg-danger"],
] as const;

const BRAND = [
  ["Carbón", "#1C1A17", "bg-carbon"],
  ["Crema", "#F6F1E7", "bg-crema"],
  ["Terracota", "#C4622D", "bg-terracota"],
  ["Oliva", "#6B7046", "bg-oliva"],
  ["Oro viejo", "#B8955A", "bg-oro"],
] as const;

const TAGS: DishTagKey[] = ["vegetarian", "vegan", "glutenFree", "spicy", "new", "popular", "soldOut"];

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line py-12">
      <h2 className="eyebrow mb-6">{title}</h2>
      {children}
    </section>
  );
}

export default async function StyleGuidePage({ params }: { params: Promise<{ lang: string }> }) {
  const { t } = await resolveLocale(params);
  const g = t.styleGuide;

  return (
    <>
      <PageHeader eyebrow="Casa Leña · Design system" title={g.title} lead={g.lead} />
      <ThemePreview>
        <div className="container-x pb-16">
          <Block title={g.colors}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {SWATCHES.map(([name, cls]) => (
                <div key={name} className="card overflow-hidden">
                  <div className={`h-16 border-b border-line ${cls}`} />
                  <p className="px-3 py-2 font-mono text-xs">{name}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              {BRAND.map(([name, hex, cls]) => (
                <div key={name} className="flex items-center gap-2 text-sm">
                  <span className={`h-8 w-8 rounded-full border border-line ${cls}`} />
                  <span>
                    {name} <span className="font-mono text-xs text-muted">{hex}</span>
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-6 max-w-2xl text-sm text-muted">{g.themeNote}</p>
          </Block>

          <Block title={g.typography}>
            <div className="grid gap-10 lg:grid-cols-2">
              <div className="space-y-4">
                <p className="eyebrow">{g.display}</p>
                <p className="h-display text-6xl">Casa Leña</p>
                <p className="h-display text-4xl">{t.home.momentsTitle}</p>
                <p className="h-display text-2xl">{g.sampleDish}</p>
              </div>
              <div className="space-y-4">
                <p className="eyebrow">{g.body} · Manrope</p>
                <p className="text-lg leading-relaxed">{t.home.lead}</p>
                <p className="leading-relaxed text-muted">{g.sampleDishText}</p>
                <p className="text-sm text-muted">0123456789 · $ 58.000 · 7:00 – 22:00</p>
              </div>
            </div>
          </Block>

          <Block title={g.buttons}>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn-primary">
                <CalendarIcon className="h-4 w-4" /> {t.actions.reserveTable}
              </button>
              <button type="button" className="btn-accent">{t.actions.orderOnline}</button>
              <button type="button" className="btn-outline">{t.actions.viewMenu}</button>
              <button type="button" className="btn-ghost">
                {t.actions.directions} <ArrowRight className="h-4 w-4" />
              </button>
              <button type="button" className="btn-primary btn-sm">{t.actions.order}</button>
              <button type="button" className="btn-primary btn-lg">{t.actions.reserve}</button>
              <button type="button" className="btn-primary" disabled>{t.actions.order}</button>
            </div>
            <div className="mt-6 inline-flex flex-wrap gap-3 rounded-card bg-carbon p-5">
              <button type="button" className="btn-on-image">{t.actions.viewMenu}</button>
              <button type="button" className="btn-primary">{t.actions.reserve}</button>
            </div>
          </Block>

          <Block title={g.tags}>
            <div className="flex flex-wrap gap-2">
              {TAGS.map((k) => (
                <DishTag key={k} tag={k} label={t.tags[k]} />
              ))}
            </div>
          </Block>

          <Block title={g.cards}>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <article className="card overflow-hidden">
                <div className="relative aspect-[4/3] bg-surface-2">
                  <Image src={DEMO_IMAGES.dish} alt="" fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover" />
                </div>
                <div className="p-5">
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    <DishTag tag="popular" label={t.tags.popular} />
                    <DishTag tag="glutenFree" label={t.tags.glutenFree} />
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="h-display text-2xl">{g.sampleDish}</h3>
                    <span className="shrink-0 font-semibold">{g.samplePrice}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{g.sampleDishText}</p>
                </div>
              </article>
              <article className="card flex items-start gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-line pb-2">
                    <h3 className="font-semibold">{g.sampleDish}</h3>
                    <span className="font-semibold">{g.samplePrice}</span>
                  </div>
                  <p className="mt-2 text-sm text-muted">{g.sampleDishText}</p>
                  <div className="mt-3 flex gap-1.5">
                    <DishTag tag="spicy" label={t.tags.spicy} />
                    <DishTag tag="new" label={t.tags.new} />
                  </div>
                </div>
              </article>
              <article className="rounded-card bg-inverse p-6 text-on-inverse">
                <p className="eyebrow !text-inverse-muted">{t.home.moments[2].time}</p>
                <h3 className="h-display mt-2 text-3xl">{t.home.moments[2].name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-inverse-muted">{t.home.moments[2].text}</p>
              </article>
            </div>
          </Block>

          <Block title={g.forms}>
            <form className="grid max-w-2xl gap-5 sm:grid-cols-2" action="#">
              <div>
                <label htmlFor="sg-name" className="label">{g.name}</label>
                <input id="sg-name" className="field" placeholder={g.namePlaceholder} />
              </div>
              <div>
                <label htmlFor="sg-guests" className="label">{g.guests}</label>
                <select id="sg-guests" className="field" defaultValue="2">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sg-error" className="label">{g.name}</label>
                <input id="sg-error" className="field" aria-invalid="true" aria-describedby="sg-error-msg" />
                <p id="sg-error-msg" className="error-text">{g.fieldError}</p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="sg-notes" className="label">{g.notes}</label>
                <textarea id="sg-notes" className="field-area" placeholder={g.notesPlaceholder} />
              </div>
            </form>
          </Block>
        </div>
      </ThemePreview>
    </>
  );
}
