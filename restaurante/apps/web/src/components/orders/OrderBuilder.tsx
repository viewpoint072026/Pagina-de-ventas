"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BagIcon, ChevronRight, ClockIcon, HeartIcon, PlusIcon, SearchIcon } from "@/components/icons";
import { DishTags, SOLD_OUT_IMAGE } from "@/components/menu/DishCard";
import { DishImage } from "@/components/menu/DishImage";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { cx, formatCop } from "@/lib/format";
import { filterMenu, priceAt, servedIn, type MenuData, type MenuDish } from "@/lib/menu";
import type { OrderOptions, OrderType } from "@/lib/orders";
import { CartLines } from "./CartLines";
import { useCart } from "./CartProvider";
import { DishDialog } from "./DishDialog";
import { useQuote } from "./useQuote";

/** Carta para pedir: domicilio o recoger, sede, platos con opciones y el pedido siempre a la vista. */
export function OrderBuilder({ menu, options }: { menu: MenuData; options: OrderOptions }) {
  const { t, href } = useI18n();
  const o = t.orders;
  const { cart, ready, count, update, fit } = useCart();
  const { quote, error } = useQuote(cart);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  // Ajusta lo guardado a lo disponible y abre el plato que viene de su página (?plato=).
  useEffect(() => {
    if (!ready) return;
    fit(options);
    const p = new URLSearchParams(window.location.search);
    const sede = p.get("sede");
    if (sede && options.locations.some((l) => l.slug === sede)) {
      update({ location: sede, zoneId: null, neighborhood: null });
      fit(options);
    }
    const plato = p.get("plato");
    if (plato && menu.categories.some((c) => c.dishes.some((d) => d.slug === plato))) setOpen(plato);
    if (sede || plato) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [ready, fit, update, options, menu.categories]);

  useEffect(() => {
    if (!added) return;
    const id = setTimeout(() => setAdded(null), 3000);
    return () => clearTimeout(id);
  }, [added]);

  const location = options.locations.find((l) => l.slug === cart.location) ?? options.locations[0];
  const categories = useMemo(() => filterMenu(menu.categories, { q, service: null, diets: [], without: [], location: location.slug }), [menu.categories, q, location.slug]);
  const types: { type: OrderType; label: string; on: boolean }[] = [
    { type: "DELIVERY", label: o.delivery, on: options.delivery && location.zones.length > 0 },
    { type: "PICKUP", label: o.pickup, on: options.pickup },
  ];
  const subtotal = quote?.subtotal ?? cart.lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0);
  const minZone = cart.type === "DELIVERY" ? location.zones.find((z) => z.id === cart.zoneId) : undefined;

  const cartBox = (
    <>
      <h2 id="tu-pedido" className="h-display text-2xl">{o.yourOrder}</h2>
      {count === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">{o.empty}</p>
      ) : (
        <>
          <div className="mt-5"><CartLines quote={quote} /></div>
          <div className="flex items-baseline justify-between border-t border-line pt-4">
            <span className="text-sm text-muted">{o.subtotal}</span>
            <span className="h-display text-2xl tabular-nums">{formatCop(subtotal)}</span>
          </div>
          {minZone && subtotal < minZone.minOrder && <p className="mt-2 text-[13px] text-muted">{fill(o.minOrder, { amount: formatCop(minZone.minOrder) })}</p>}
          {quote?.freeDeliveryIn ? <p className="mt-2 text-[13px] text-muted">{fill(o.freeIn, { amount: formatCop(quote.freeDeliveryIn) })}</p> : null}
          {error && <p role="alert" className="error-text">{error}</p>}
          <Link href={href("/pedidos/pagar")} className="btn-primary mt-4 w-full">{o.checkout}</Link>
          <p className="mt-3 text-center text-[12px] text-muted">{o.directNote}</p>
        </>
      )}
    </>
  );

  return (
    <div className="container-x py-8 lg:py-12">
      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:p-5">
        <fieldset className="sm:w-72">
          <legend className="label">{o.how}</legend>
          <div className="flex gap-1 rounded-btn bg-surface-2 p-1">
            {types.map((x) => (
              <button key={x.type} type="button" disabled={!x.on} aria-pressed={cart.type === x.type} onClick={() => update({ type: x.type })} className={cx("h-10 flex-1 rounded-btn px-3 text-sm font-semibold transition-colors disabled:opacity-40", cart.type === x.type ? "bg-surface shadow-sm" : "text-muted hover:text-fg")}>
                {x.label}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="flex-1">
          <span className="label">{o.location}</span>
          <select
            className="field"
            value={location.slug}
            onChange={(e) => {
              update({ location: e.target.value, zoneId: null, neighborhood: null });
              fit(options);
            }}
          >
            {options.locations.map((l) => <option key={l.slug} value={l.slug}>{l.name} · {l.city}</option>)}
          </select>
        </label>
        <p className="flex items-center gap-2 text-sm text-muted sm:h-12">
          <ClockIcon className="h-4 w-4" />
          {fill(o.eta, { n: String(cart.type === "PICKUP" ? options.pickupMinutes : (minZone?.etaMinutes ?? Math.min(...location.zones.map((z) => z.etaMinutes), 60))) })}
        </p>
      </div>

      <div className="mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
        <div className="min-w-0">
          <div className="sticky top-16 z-30 -mx-4 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur-xl sm:mx-0 sm:px-0 lg:top-20">
            <label className="relative block">
              <span className="sr-only">{t.menu.search}</span>
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.menu.searchPlaceholder} className="field h-11 pl-9" />
            </label>
            <nav aria-label={t.menu.categories} className="mt-2 flex gap-1 overflow-x-auto [scrollbar-width:none]">
              {categories.map((c) => <a key={c.slug} href={`#pedir-${c.slug}`} className="shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap text-muted hover:bg-surface-2 hover:text-fg">{c.name}</a>)}
            </nav>
          </div>

          {categories.length === 0 && <p className="py-16 text-center text-muted">{t.menu.noResults}</p>}
          {categories.map((c) => (
            <section key={c.slug} id={`pedir-${c.slug}`} aria-labelledby={`pedir-${c.slug}-t`} className="scroll-mt-48 pt-10">
              <h2 id={`pedir-${c.slug}-t`} className="h-display text-2xl sm:text-3xl">{c.name}</h2>
              <ul className="mt-3 divide-y divide-line">
                {c.dishes.map((d) => <DishRow key={d.slug} dish={d} location={location.slug} now={servedIn(d.services, menu.currentService)} onPick={() => setOpen(d.slug)} />)}
              </ul>
            </section>
          ))}
        </div>

        <aside aria-labelledby="tu-pedido" id="pedido" className="mt-12 scroll-mt-24 lg:mt-0">
          <div className="card p-5 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto">{ready ? cartBox : <div className="skeleton h-32" />}</div>
        </aside>
      </div>

      {/* Barra móvil: el pedido siempre a un toque. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden">
        {count > 0 ? (
          <Link href={href("/pedidos/pagar")} className="btn-primary flex w-full justify-between px-5">
            <span className="inline-flex items-center gap-2"><BagIcon className="h-4 w-4" /> {fill(count === 1 ? o.itemsOne : o.items, { n: String(count) })}</span>
            <span className="inline-flex items-center gap-1 tabular-nums">{formatCop(subtotal)} <ChevronRight className="h-4 w-4" /></span>
          </Link>
        ) : (
          <p className="flex h-12 items-center justify-center text-sm text-muted">{o.emptyBar}</p>
        )}
      </div>

      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8">
        {added && <p className="rounded-btn bg-inverse px-5 py-3 text-sm font-semibold text-on-inverse shadow-lg animate-fade-in">{fill(o.added, { name: added })}</p>}
      </div>

      {open && (
        <DishDialog
          slug={open}
          location={location.slug}
          onClose={(name) => {
            setOpen(null);
            if (name) setAdded(name);
          }}
        />
      )}
    </div>
  );
}

function DishRow({ dish: d, location, now, onPick }: { dish: MenuDish; location: string; now: boolean; onPick: () => void }) {
  const { t } = useI18n();
  return (
    <li className={"relative flex gap-4 py-4"}>
      <div className="min-w-0 flex-1">
        <h3 className="flex items-center gap-2 text-[17px] leading-snug font-semibold">
          {d.name}
          {d.popular && <HeartIcon className="h-4 w-4 shrink-0 fill-current text-primary" />}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{d.description}</p>
        <DishTags dish={d} className="mt-2" />
        <p className="mt-2 font-semibold tabular-nums">{formatCop(priceAt(d, location))}</p>
        {!now && !d.soldOut && <p className="mt-1 text-[13px] text-muted">{fill(t.orders.onlyIn, { services: d.services.map((s) => t.menu.services[s]).join(" · ") })}</p>}
      </div>
      <div className="relative h-28 w-28 shrink-0">
        <div className="absolute inset-0 overflow-hidden rounded-card bg-surface-2"><DishImage src={d.image} alt="" sizes="112px" className={d.soldOut ? SOLD_OUT_IMAGE : undefined} /></div>
        {!d.soldOut && (
          <button type="button" onClick={onPick} aria-label={fill(t.orders.addDish, { name: d.name })} className="absolute -right-1 -bottom-1 grid h-11 w-11 place-items-center rounded-full bg-primary text-on-primary shadow-md after:absolute after:-inset-2 hover:bg-primary-hover">
            <PlusIcon className="h-5 w-5" />
          </button>
        )}
      </div>
    </li>
  );
}
