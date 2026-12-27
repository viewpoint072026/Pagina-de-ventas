"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { fill } from "@/i18n/dictionaries";
import { cx } from "@/lib/format";
import { ALLERGENS, DIET_TAGS, filterMenu, MEAL_SERVICES, TAG_KEY, type AllergenCode, type DishTagCode, type MealService, type MenuData } from "@/lib/menu";
import { CloseIcon, CoffeeIcon, FilterIcon, MoonIcon, SearchIcon, SunIcon } from "../icons";
import { DishCard } from "./DishCard";

const SERVICE_ICON: Record<MealService, typeof SunIcon> = { CAFE: CoffeeIcon, ALMUERZO: SunIcon, CENA: MoonIcon };

/** Lee y escribe ?sede= y ?horario= para que la carta filtrada se pueda compartir. */
function readQuery(locations: string[]) {
  const p = new URLSearchParams(window.location.search);
  const sede = p.get("sede");
  const horario = p.get("horario")?.toUpperCase();
  return {
    location: sede && locations.includes(sede) ? sede : null,
    service: MEAL_SERVICES.includes(horario as MealService) ? (horario as MealService) : null,
  };
}

/**
 * Carta interactiva: barra de categorías fija que sigue el scroll, búsqueda, horario del día
 * (café, almuerzo, cena), filtros por dieta y alérgenos, y sede. `mode="table"` es la versión del
 * menú QR: abre en el horario actual y omite los destacados.
 */
export function MenuBrowser({ menu, mode = "full", initialLocation = null }: { menu: MenuData; mode?: "full" | "table"; initialLocation?: string | null }) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [service, setService] = useState<MealService | null>(mode === "table" ? menu.currentService : null);
  const [location, setLocation] = useState<string | null>(initialLocation);
  const [diets, setDiets] = useState<DishTagCode[]>([]);
  const [without, setWithout] = useState<AllergenCode[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  // Sede y horario desde la URL (solo en el navegador, para que la página siga siendo estática).
  useEffect(() => {
    if (mode === "table") return;
    const fromUrl = readQuery(menu.locations.map((l) => l.slug));
    if (fromUrl.location) setLocation(fromUrl.location);
    if (fromUrl.service) setService(fromUrl.service);
  }, [menu.locations, mode]);

  useEffect(() => {
    if (mode === "table") return;
    const url = new URL(window.location.href);
    if (location) url.searchParams.set("sede", location);
    else url.searchParams.delete("sede");
    if (service) url.searchParams.set("horario", service.toLowerCase());
    else url.searchParams.delete("horario");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [location, service, mode]);

  const categories = useMemo(() => filterMenu(menu.categories, { q, service, diets, without, location }), [menu.categories, q, service, diets, without, location]);
  const total = categories.reduce((n, c) => n + c.dishes.length, 0);
  const filtered = Boolean(q || diets.length || without.length);
  const filterCount = diets.length + without.length;

  // Categoría visible: resalta su botón en la barra y lo trae a la vista.
  useEffect(() => {
    const sections = categories.map((c) => document.getElementById(`cat-${c.slug}`)).filter(Boolean) as HTMLElement[];
    if (!sections.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id.slice(4));
        // De vuelta arriba de la carta (tecla Inicio, atrás del navegador) no queda marcada la última.
        else if (sections[0].getBoundingClientRect().top > 140) setActive(sections[0].id.slice(4));
      },
      { rootMargin: "-140px 0px -60% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [categories]);

  useEffect(() => {
    const btn = active ? navRef.current?.querySelector<HTMLElement>(`[data-cat="${active}"]`) : null;
    if (btn && navRef.current) navRef.current.scrollTo({ left: btn.offsetLeft - 16, behavior: "smooth" });
  }, [active]);

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const clear = () => {
    setQ("");
    setDiets([]);
    setWithout([]);
  };

  return (
    <div>
      {/* Horario, búsqueda, sede y filtros. */}
      <div className="border-b border-line">
        <div className="container-x flex flex-wrap items-center gap-2 py-3 sm:gap-3">
          <div role="group" aria-label={t.menu.servedIn} className="-mx-1 flex w-[calc(100%+0.5rem)] gap-1 overflow-x-auto rounded-btn bg-surface-2 p-1 sm:mx-0 sm:w-auto">
            {[null, ...MEAL_SERVICES].map((s) => {
              const Icon = s ? SERVICE_ICON[s] : null;
              const on = service === s;
              return (
                <button
                  key={s ?? "all"}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setService(s)}
                  className={cx("inline-flex h-9 shrink-0 items-center gap-1.5 rounded-btn px-3 text-[13px] font-semibold transition-colors", on ? "segment-on" : "text-muted hover:text-fg")}
                >
                  {Icon && <Icon className="h-4 w-4" />}
                  {s ? t.menu.services[s] : t.menu.allDay}
                  {s === menu.currentService && <span className="h-1.5 w-1.5 rounded-full bg-ok" title={t.menu.now} aria-label={`(${t.menu.now})`} />}
                </button>
              );
            })}
          </div>
          <label className="relative min-w-0 flex-1 sm:ml-auto sm:max-w-72">
            <span className="sr-only">{t.menu.search}</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.menu.searchPlaceholder} className="field h-11 pl-9" />
          </label>
          {menu.locations.length > 1 && mode === "full" && (
            <label className="order-last w-full sm:order-none sm:w-auto">
              <span className="sr-only">{t.menu.location}</span>
              <select value={location ?? ""} onChange={(e) => setLocation(e.target.value || null)} className="field h-11 w-full pr-8 text-[13px] sm:w-auto">
                <option value="">{t.menu.allLocations}</option>
                {menu.locations.map((l) => (
                  <option key={l.slug} value={l.slug}>{l.name}</option>
                ))}
              </select>
            </label>
          )}
          <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} aria-controls="filtros-menu" className="btn-outline btn-sm h-11 shrink-0 px-3 sm:px-4">
            <FilterIcon className="h-4 w-4" /> <span className="sr-only sm:not-sr-only">{t.menu.filters}</span>
            {filterCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] text-on-primary">{filterCount}</span>}
          </button>
        </div>

        {showFilters && (
          <div id="filtros-menu" className="container-x grid gap-4 border-t border-line py-4 md:grid-cols-[auto_1fr]">
            <fieldset>
              <legend className="label">{t.menu.diet}</legend>
              <div className="flex flex-wrap gap-2">
                {DIET_TAGS.map((tag) => (
                  <Chip key={tag} on={diets.includes(tag)} onClick={() => setDiets((d) => toggle(d, tag))}>{t.tags[TAG_KEY[tag]]}</Chip>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="label">{t.menu.without}</legend>
              <p className="-mt-1 mb-2 text-[12px] text-muted">{t.menu.withoutHint}</p>
              <div className="flex flex-wrap gap-2">
                {ALLERGENS.map((a) => (
                  <Chip key={a} on={without.includes(a)} onClick={() => setWithout((w) => toggle(w, a))}>{t.menu.allergens[a]}</Chip>
                ))}
              </div>
            </fieldset>
          </div>
        )}

      </div>

      {/* Barra de categorías fija: sigue el scroll. */}
      <div className="sticky top-16 z-40 border-b border-line bg-bg/95 backdrop-blur-xl lg:top-20">
        <nav aria-label={t.menu.categories} ref={navRef} className="container-x flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]">
          {categories.map((c) => (
            <a
              key={c.slug}
              href={`#cat-${c.slug}`}
              data-cat={c.slug}
              aria-current={active === c.slug ? "true" : undefined}
              className={cx("shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors", active === c.slug ? "bg-fg text-bg" : "text-muted hover:bg-surface-2 hover:text-fg")}
            >
              {c.name}
            </a>
          ))}
        </nav>
      </div>

      <div className="container-x py-10 lg:py-14">
        <div className="mb-8 flex flex-wrap items-center gap-3 text-sm text-muted" aria-live="polite">
          <span>{total === 1 ? t.menu.resultsOne : fill(t.menu.results, { n: String(total) })}</span>
          {filtered && (
            <button type="button" onClick={clear} className="inline-flex items-center gap-1 font-semibold text-fg underline-offset-4 hover:underline">
              <CloseIcon className="h-3.5 w-3.5" /> {t.menu.clear}
            </button>
          )}
        </div>

        {total === 0 ? (
          <div className="card px-6 py-16 text-center">
            <p className="h-display text-2xl">{t.menu.noResults}</p>
            <p className="mt-2 text-muted">{t.menu.noResultsHint}</p>
            <button type="button" onClick={() => { clear(); setService(null); }} className="btn-outline btn-sm mt-6">{t.menu.clear}</button>
          </div>
        ) : (
          <div className="space-y-16 lg:space-y-20">
            {categories.map((c) => (
              <section key={c.slug} id={`cat-${c.slug}`} aria-labelledby={`cat-${c.slug}-t`} className="scroll-mt-32 lg:scroll-mt-36">
                <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-line pb-4">
                  <div>
                    <h2 id={`cat-${c.slug}-t`} className="h-display text-3xl sm:text-4xl">{c.name}</h2>
                    {c.description && <p className="mt-2 max-w-2xl text-muted">{c.description}</p>}
                  </div>
                  {c.services.length > 0 && c.services.length < 3 && (
                    <p className="text-[13px] font-semibold text-muted">{c.services.map((s) => t.menu.services[s]).join(" · ")}</p>
                  )}
                </header>
                <div className="grid gap-x-10 gap-y-2 lg:grid-cols-2">
                  {c.dishes.map((d) => (
                    <DishCard key={d.slug} dish={d} location={location} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx("h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-colors", on ? "border-fg bg-fg text-bg" : "border-line bg-surface text-fg hover:border-fg/40")}
    >
      {children}
    </button>
  );
}
