"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FormError, PaymentPicker } from "@/components/events/ui";
import { CheckIcon, ClockIcon, CloseIcon, PinIcon, WhatsAppIcon } from "@/components/icons";
import { useSite } from "@/components/SiteProvider";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, ApiError, errorMessage } from "@/lib/api";
import { runPaymentAction, type PaymentAction, type PaymentMethod } from "@/lib/events";
import { cx } from "@/lib/format";
import { orderWhen, type OrderStatus, type TrackedOrder } from "@/lib/orders";
import { whatsappHref } from "@/lib/site";
import { Totals } from "./Totals";

const FINAL: OrderStatus[] = ["DELIVERED", "CANCELLED", "REFUNDED"];

/** Seguimiento con el enlace privado: estado en vivo, pago pendiente, resumen y cancelación. */
export function OrderTracking() {
  const { lang, t, href } = useI18n();
  const { site } = useSite();
  const o = t.orders;
  const tr = o.tracking;
  const params = useSearchParams();
  const number = params.get("pedido") ?? "";
  const token = params.get("token") ?? "";
  // Wompi añade ?id=… y Mercado Pago ?payment_id=… al volver.
  const tx = params.get("id") ?? params.get("payment_id") ?? "";
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const base = `/orders/${encodeURIComponent(number)}`;
  const query = new URLSearchParams({ token, lang }).toString();

  const load = useCallback(async () => {
    if (!number || !token) return setMissing(true);
    try {
      setOrder(await api<TrackedOrder>(`${base}?${query}${tx ? `&tx=${encodeURIComponent(tx)}` : ""}`));
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 400)) setMissing(true);
      else setError(errorMessage(e));
    }
  }, [number, token, base, query, tx]);

  useEffect(() => {
    void load();
  }, [load]);
  const status = order?.status;
  useEffect(() => {
    if (!status || FINAL.includes(status)) return;
    // Con la pestaña oculta no se consulta; al volver, se actualiza de inmediato.
    const tick = () => document.visibilityState === "visible" && void load();
    const id = setInterval(tick, status === "PENDING_PAYMENT" ? 5000 : 15_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [status, load]);

  if (missing) {
    return (
      <Box>
        <h1 className="h-display text-3xl">{tr.notFound}</h1>
        <p className="mt-3 text-muted">{tr.notFoundText}</p>
        <Link href={href("/pedidos")} className="btn-primary mt-6">{o.seeMenu}</Link>
      </Box>
    );
  }
  if (!order) return <Box>{error ? <FormError message={error} /> : <div aria-busy="true" className="skeleton h-64" />}</Box>;

  const delivery = order.type === "DELIVERY";
  const steps: OrderStatus[] = delivery ? ["RECEIVED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"] : ["RECEIVED", "PREPARING", "READY", "DELIVERED"];
  // A domicilio, «listo» es parte de la preparación: el cliente lo ve cuando sale.
  const at = steps.indexOf(delivery && order.status === "READY" ? "PREPARING" : order.status);
  const stepLabel = (s: OrderStatus) => (s === "DELIVERED" && !delivery ? tr.pickedUp : tr.steps[s as keyof typeof tr.steps]);
  const timeOf = (s: OrderStatus) => order.history.findLast((h) => h.status === s)?.at;
  const waiting = order.status === "PENDING_PAYMENT";
  const failed = waiting && ["DECLINED", "ERROR", "VOIDED"].includes(order.paymentStatus);
  const latePayment = order.status === "CANCELLED" && order.paid && order.paymentStatus === "APPROVED" && order.paymentMethod !== null;
  const when = order.estimatedAt && orderWhen(order.estimatedAt, lang, order.scheduledFor ? undefined : { hour: "numeric", minute: "2-digit" });
  const title = waiting ? (failed ? tr.failed : tr.waiting) : order.status === "CANCELLED" ? tr.cancelled : order.status === "REFUNDED" ? tr.refunded : order.status === "DELIVERED" ? tr.delivered : fill(tr.thanks, { name: order.name.split(" ")[0] });
  const text = waiting
    ? failed ? tr.failedText : tr.waitingText
    : latePayment ? tr.latePayment
      : order.status === "CANCELLED" ? (order.cancelReason ?? tr.cancelledText)
        : order.status === "REFUNDED" ? tr.refundedText
          : order.status === "DELIVERED" ? tr.deliveredText
            : fill(delivery ? tr.arrives : tr.readyAt, { time: when ?? "" });
  const Icon = waiting && !failed ? ClockIcon : failed || order.status === "CANCELLED" || order.status === "REFUNDED" ? CloseIcon : CheckIcon;
  const chosen = order.paymentMethods.find((x) => x.method === method && x.available);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box>
      <div role="status" aria-live="polite" className="flex items-start gap-4">
        <span className={cx("grid h-12 w-12 shrink-0 place-items-center rounded-full", Icon === CheckIcon ? "bg-ok/12 text-ok" : Icon === ClockIcon ? "bg-oro/20" : "bg-danger/10 text-danger")}><Icon className="h-6 w-6" /></span>
        <div>
          <p className="text-sm text-muted">{fill(tr.number, { number: order.number })}</p>
          <h1 className="h-display mt-1 text-3xl">{title}</h1>
          <p className="mt-2 leading-relaxed text-muted">{text}</p>
        </div>
      </div>

      {at >= 0 && (
        <ol className="mt-8 grid grid-cols-4 gap-2">
          {steps.map((s, i) => {
            const time = i <= at ? timeOf(s) : undefined;
            return (
              <li key={s} aria-current={i === at ? "step" : undefined}>
                <span className={cx("block h-1.5 rounded-full", i <= at ? "bg-primary" : "bg-surface-2")} />
                <span className={cx("mt-2 block text-[12px] leading-tight sm:text-sm", i === at ? "font-semibold" : "text-muted")}>{stepLabel(s)}</span>
                {time && <span className="block text-[12px] text-muted tabular-nums">{orderWhen(time, lang, { hour: "numeric", minute: "2-digit" })}</span>}
              </li>
            );
          })}
        </ol>
      )}

      {waiting && (
        <form
          className="mt-8 space-y-4 rounded-card border border-line p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!chosen) return setError(o.chooseMethod);
            void run(async () => {
              const r = await api<{ action: PaymentAction }>(`${base}/pay?${query}`, { method: "POST", json: { method: chosen.method } });
              if (!runPaymentAction(r.action)) await load();
            });
          }}
        >
          <PaymentPicker options={order.paymentMethods} value={chosen?.method ?? null} onChange={setMethod} legend={tr.payAgain} cod={{ label: delivery ? o.cod : o.codPickup, description: o.codText }} />
          <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? o.sending : tr.pay}</button>
        </form>
      )}

      <div className="mt-8 rounded-card border border-line p-5">
        <p className="flex items-start gap-2 text-sm"><PinIcon className="mt-0.5 h-4 w-4 shrink-0" /> <span>{delivery ? order.address : `${order.location.name} · ${order.location.address}, ${order.location.city}`}</span></p>
        <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
          {order.items.map((i, n) => (
            <li key={n} className="py-3">
              <span className="font-semibold">{i.quantity} × {i.name}</span>
              {(i.options.length > 0 || i.notes) && <span className="block text-[13px] text-muted">{[...i.options, i.notes].filter(Boolean).join(" · ")}</span>}
            </li>
          ))}
        </ul>
        <Totals delivery={delivery} className="border-t border-line pt-4" values={{ ...order, coupon: order.couponCode, giftCard: order.giftCardAmount }} />
        {!waiting && order.status !== "CANCELLED" && order.status !== "REFUNDED" && (
          <p className="mt-2 text-right text-[13px] text-muted">{order.due === 0 ? o.coveredByGift : order.paid ? tr.paid : delivery ? tr.payOnDelivery : tr.payAtPickup}</p>
        )}
      </div>

      <div className="mt-6"><FormError message={error} /></div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <a href={whatsappHref(order.location.whatsapp ?? site.whatsapp, fill(tr.whatsappMessage, { number: order.number }))} target="_blank" rel="noopener noreferrer" className="btn-outline"><WhatsAppIcon className="h-4 w-4" /> {tr.help}</a>
        {FINAL.includes(order.status) && <Link href={href("/pedidos")} className="btn-primary">{tr.again}</Link>}
        {order.canCancel && (asking ? (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            {tr.cancelQuestion}
            <button type="button" disabled={busy} className="btn btn-sm bg-danger text-white" onClick={() => void run(async () => { setOrder(await api<TrackedOrder>(`${base}/cancel?${query}`, { method: "POST" })); setAsking(false); })}>{tr.confirmCancel}</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setAsking(false)}>{tr.keep}</button>
          </span>
        ) : (
          <button type="button" className="text-sm font-semibold text-danger underline underline-offset-2" onClick={() => setAsking(true)}>{tr.cancel}</button>
        ))}
      </div>
    </Box>
  );
}

function Box({ children }: { children: React.ReactNode }) {
  return <div className="container-x py-10 lg:py-16"><div className="card mx-auto max-w-2xl p-5 sm:p-10">{children}</div></div>;
}
