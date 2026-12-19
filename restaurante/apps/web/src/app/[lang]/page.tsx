import Image from "next/image";
import Link from "next/link";
import { ActionButtons } from "@/components/layout/ActionButtons";
import { OpenStatus } from "@/components/layout/OpenStatus";
import { CoffeeIcon, FlameIcon, MoonIcon, SunIcon } from "@/components/icons";
import { SectionHeader } from "@/components/ui/Section";
import { resolveLocale } from "@/i18n/server";
import { localizePath } from "@/i18n/routes";
import { DEMO_IMAGES } from "@/lib/images";

const MOMENTS = [
  { img: DEMO_IMAGES.cafe, Icon: CoffeeIcon },
  { img: DEMO_IMAGES.lunch, Icon: SunIcon },
  { img: DEMO_IMAGES.dinner, Icon: MoonIcon },
];

/**
 * Inicio provisional de la tarea 1: muestra la marca y el sistema de diseño.
 * La tarea 7 lo completa con plato del mes, más pedidos, reseñas, eventos, galería y mapa,
 * en el orden que define el tema (THEME_CONFIG.homeSections).
 */
export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await resolveLocale(params);

  return (
    <>
      <section className="relative isolate flex min-h-[78svh] items-end overflow-hidden bg-carbon text-crema">
        <Image src={DEMO_IMAGES.hero} alt="" fill priority sizes="100vw" className="-z-10 object-cover opacity-70" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-carbon via-carbon/50 to-carbon/10" />
        <div className="container-x pt-32 pb-14 lg:pb-20">
          <p className="eyebrow mb-4 !text-crema/80 animate-fade-up">{t.home.eyebrow}</p>
          <h1 className="h-display max-w-4xl text-5xl text-crema sm:text-6xl lg:text-8xl animate-fade-up [animation-delay:80ms]">{t.home.title}</h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-crema/85 sm:text-lg animate-fade-up [animation-delay:160ms]">{t.home.lead}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3 animate-fade-up [animation-delay:240ms]">
            <ActionButtons size="lg" onImage />
            <Link href={localizePath("/menu", lang)} className="btn-on-image btn-lg">
              {t.actions.viewMenu}
            </Link>
          </div>
          <OpenStatus className="mt-8 rounded-full bg-carbon/60 px-4 py-2 text-sm backdrop-blur" />
        </div>
      </section>

      <section className="section-y">
        <div className="container-x">
          <SectionHeader eyebrow={t.meta.tagline} title={t.home.momentsTitle} />
          <div className="grid gap-6 md:grid-cols-3">
            {t.home.moments.map((m, i) => {
              const { img, Icon } = MOMENTS[i];
              return (
                <article key={m.name} className="group card overflow-hidden">
                  <div className="relative aspect-[4/5] overflow-hidden bg-surface-2">
                    <Image src={img} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-[1.2s] group-hover:scale-105" />
                    <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-btn bg-bg/90 px-3 py-1.5 text-xs font-semibold text-fg backdrop-blur">
                      <Icon className="h-4 w-4" /> {m.time}
                    </span>
                  </div>
                  <div className="p-6">
                    <h3 className="h-display text-3xl">{m.name}</h3>
                    <p className="mt-2 leading-relaxed text-muted">{m.text}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-accent text-on-accent">
        <div className="container-x grid items-center gap-8 py-14 md:grid-cols-[auto_1fr_auto] lg:py-16">
          <FlameIcon className="h-12 w-12 opacity-80" strokeWidth={1.2} />
          <div>
            <h2 className="h-display text-3xl sm:text-4xl">{t.home.directTitle}</h2>
            <p className="mt-2 max-w-2xl leading-relaxed opacity-85">{t.home.directText}</p>
          </div>
          <Link href={localizePath("/pedidos", lang)} className="btn bg-on-accent text-accent hover:opacity-90">
            {t.actions.orderOnline}
          </Link>
        </div>
      </section>

      <section className="container-x py-12 text-center">
        <p className="mx-auto max-w-xl text-sm text-muted">{t.home.comingSoon}</p>
      </section>
    </>
  );
}
