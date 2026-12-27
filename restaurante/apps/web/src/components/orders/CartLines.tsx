"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { cx, formatCop } from "@/lib/format";
import type { Quote } from "@/lib/orders";
import { useCart } from "./CartProvider";
import { QtyStepper } from "./QtyStepper";

/** Platos del carrito con cantidad y, si algo impide pedirlos, el motivo. */
export function CartLines({ quote }: { quote: Quote | null }) {
  const { t } = useI18n();
  const { cart, quantity } = useCart();
  // La cotización puede ir un cambio atrás: solo se usa si corresponde a los mismos platos.
  const q = quote && quote.lines.length === cart.lines.length && quote.lines.every((l, i) => l.slug === cart.lines[i].dish) ? quote : null;
  return (
    <ul className="divide-y divide-line">
      {cart.lines.map((l, i) => {
        const ql = q?.lines[i];
        const problem = q?.problems.find((p) => p.line === i);
        const options = ql?.options.length ? ql.options : l.optionNames;
        const name = ql?.name ?? l.name;
        return (
          <li key={l.key} className="py-4 first:pt-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{name}</p>
                {options.length > 0 && <p className="mt-0.5 text-[13px] text-muted">{options.join(" · ")}</p>}
                {l.notes && <p className="mt-0.5 text-[13px] text-muted">{t.orders.note}: {l.notes}</p>}
              </div>
              <p className={cx("shrink-0 font-semibold tabular-nums", problem && "text-muted")}>{formatCop((ql?.unitPrice || l.unitPrice) * l.quantity)}</p>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <QtyStepper value={l.quantity} onChange={(n) => quantity(l.key, n)} name={name} removable />
              {l.quantity > 1 && <button type="button" onClick={() => quantity(l.key, 0)} className="text-[13px] text-muted underline underline-offset-2 hover:text-fg">{t.orders.remove}</button>}
            </div>
            {problem && <p role="alert" className="error-text">{problem.message}</p>}
          </li>
        );
      })}
    </ul>
  );
}
