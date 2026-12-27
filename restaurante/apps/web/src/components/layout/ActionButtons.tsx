"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import { parsePublicPath } from "@/i18n/routes";
import { cx } from "@/lib/format";
import { THEME_CONFIG } from "@/lib/themes";
import { useCart } from "../orders/CartProvider";
import { useSite } from "../SiteProvider";
import { BagIcon, CalendarIcon } from "../icons";

/** Reservar y Ordenar (con los platos que ya hay en el pedido) en el orden del tema: la acción principal primero. */
export function useMainActions() {
  const { t, href } = useI18n();
  const { site } = useSite();
  const { count } = useCart();
  const reserve = { key: "reserve", label: t.actions.reserve, href: href("/reservas"), Icon: CalendarIcon, count: 0 };
  const order = { key: "order", label: t.actions.order, href: href("/pedidos"), Icon: BagIcon, count };
  return THEME_CONFIG[site.theme].primaryAction === "order" ? [order, reserve] : [reserve, order];
}

/** true en la carta para pedir y en el pago: ahí la barra móvil es la del pedido. */
export function useOrdering(): boolean {
  // En el servidor la ruta llega con el idioma por defecto (/es/pedidos) y en el navegador sin él.
  const path = parsePublicPath((usePathname() ?? "/").replace(/^\/es(?=\/|$)/, "")).internalPath;
  return path === "/pedidos" || path === "/pedidos/pagar";
}

/** Número de platos en el pedido, sobre el botón Ordenar. */
export function CartCount({ n }: { n: number }) {
  const { t } = useI18n();
  if (!n) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-bg px-1 text-[11px] font-bold text-fg tabular-nums">
      {n}
      <span className="sr-only"> {t.orders.inCart}</span>
    </span>
  );
}

/** Botones Reservar y Ordenar; el primero va resaltado. `onImage` adapta el secundario a fondos oscuros o fotos. */
export function ActionButtons({ className, size = "sm", full, onImage }: { className?: string; size?: "sm" | "md" | "lg"; full?: boolean; onImage?: boolean }) {
  const actions = useMainActions();
  const sizeCls = size === "sm" ? "btn-sm" : size === "lg" ? "btn-lg" : "";
  return (
    <div className={cx("flex items-center gap-2", className)}>
      {actions.map((a, i) => (
        <Link key={a.key} href={a.href} className={cx(i === 0 ? "btn-primary" : onImage ? "btn-on-image" : "btn-outline", sizeCls, full && "flex-1")}>
          <a.Icon className="h-4 w-4" />
          {a.label}
          <CartCount n={a.count} />
        </Link>
      ))}
    </div>
  );
}
