"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FormError } from "@/components/events/ui";
import { CloseIcon } from "@/components/icons";
import { DishTags } from "@/components/menu/DishCard";
import { DishImage } from "@/components/menu/DishImage";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop } from "@/lib/format";
import { priceAt, type DishDetail } from "@/lib/menu";
import { defaultOptions, incompleteGroup, toggleOption } from "@/lib/orders";
import { useCart } from "./CartProvider";
import { QtyStepper } from "./QtyStepper";

/** Ventana para elegir opciones, nota y cantidad de un plato antes de agregarlo. En el celular sube desde abajo. */
export function DishDialog({ slug, location, onClose }: { slug: string; location: string | null; onClose: (added?: string) => void }) {
  const { lang, t } = useI18n();
  const { add } = useCart();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [dish, setDish] = useState<DishDetail | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    let alive = true;
    api<DishDetail>(`/menu/dishes/${encodeURIComponent(slug)}?lang=${lang}`)
      .then((d) => {
        if (!alive) return;
        setDish(d);
        setSelected(defaultOptions(d.modifierGroups));
      })
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [slug, lang]);

  const all = dish?.modifierGroups.flatMap((g) => g.options) ?? [];
  const chosen = all.filter((o) => selected.includes(o.id));
  const unitPrice = dish ? priceAt(dish, location) + chosen.reduce((n, o) => n + o.priceDelta, 0) : 0;

  const submit = () => {
    if (!dish) return;
    const missing = incompleteGroup(dish.modifierGroups, selected);
    if (missing) {
      setError(fill(t.orders.chooseIn, { group: missing.name }));
      document.getElementById(`${id}-${missing.id}`)?.scrollIntoView({ block: "center" });
      return;
    }
    add({ dish: dish.slug, options: chosen.map((o) => o.id), notes: notes.trim(), quantity, name: dish.name, optionNames: chosen.map((o) => o.name), image: dish.image, unitPrice });
    onClose(dish.name);
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-card bg-bg p-0 text-fg shadow-2xl backdrop:bg-carbon/60 open:animate-slide-up sm:inset-0 sm:m-auto sm:h-fit sm:max-w-xl sm:rounded-card"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <button type="button" onClick={() => onClose()} aria-label={t.orders.close} className="absolute top-3 right-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-bg/90 shadow">
          <CloseIcon className="h-5 w-5" />
        </button>
        <div className="flex-1 overflow-y-auto">
          {dish ? (
            <>
              <div className="relative aspect-[16/9] bg-surface-2"><DishImage src={dish.image} alt="" sizes="(min-width: 640px) 576px, 100vw" /></div>
              <div className="p-5 sm:p-6">
                <h2 id={`${id}-title`} className="h-display text-2xl sm:text-3xl">{dish.name}</h2>
                <p className="mt-2 leading-relaxed text-muted">{dish.description}</p>
                <DishTags dish={dish} className="mt-3" />
                {dish.allergens.length > 0 && <p className="mt-3 text-[13px] text-muted">{t.menu.allergensTitle}: {dish.allergens.map((a) => t.menu.allergens[a]).join(", ")}</p>}

                {dish.modifierGroups.map((g) => {
                  const one = g.maxSelect === 1;
                  const n = g.options.filter((o) => selected.includes(o.id)).length;
                  return (
                    <fieldset key={g.id} id={`${id}-${g.id}`} className="mt-6">
                      <legend className="flex w-full items-baseline justify-between gap-3">
                        <span className="font-semibold">{g.name}</span>
                        <span className="text-[12px] text-muted">{g.minSelect > 0 ? fill(t.orders.required, { n: String(g.minSelect) }) : fill(t.menu.optionsUpTo, { n: String(g.maxSelect) })}</span>
                      </legend>
                      <div className="mt-2 divide-y divide-line rounded-card border border-line bg-surface">
                        {g.options.map((o) => {
                          const on = selected.includes(o.id);
                          const full = !one && !on && n >= g.maxSelect;
                          return (
                            <label key={o.id} className={cx("flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2.5 text-sm", full && "cursor-not-allowed opacity-50")}>
                              <input
                                type={one && g.minSelect === 1 ? "radio" : "checkbox"}
                                name={`${id}-${g.id}`}
                                checked={on}
                                disabled={full}
                                onChange={() => {
                                  setError(null);
                                  setSelected((s) => toggleOption(g, s, o.id));
                                }}
                                className="h-4 w-4 accent-[var(--color-primary)]"
                              />
                              <span className="flex-1">{o.name}</span>
                              {o.priceDelta > 0 && <span className="text-muted tabular-nums">+ {formatCop(o.priceDelta)}</span>}
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}

                <label htmlFor={`${id}-notes`} className="label mt-6">{t.orders.dishNotes}</label>
                <input id={`${id}-notes`} className="field" maxLength={200} placeholder={t.orders.dishNotesPlaceholder} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </>
          ) : (
            <div className="p-6 pt-16">{error ? null : <div aria-busy="true" className="space-y-3"><div className="skeleton h-40" /><div className="skeleton h-8 w-2/3" /><div className="skeleton h-16" /></div>}<h2 id={`${id}-title`} className="sr-only">{t.orders.options}</h2></div>
          )}
        </div>
        <div className="border-t border-line p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {error && <div className="mb-3"><FormError message={error} /></div>}
          {dish && (dish.soldOut ? (
            <p className="text-center font-semibold text-muted">{t.tags.soldOut}</p>
          ) : (
            <div className="flex items-center gap-3">
              <QtyStepper value={quantity} onChange={setQuantity} name={dish.name} />
              <button type="button" onClick={submit} className="btn-primary min-w-0 flex-1 px-4">{t.orders.add} · {formatCop(unitPrice * quantity)}</button>
            </div>
          ))}
        </div>
      </div>
    </dialog>
  );
}
