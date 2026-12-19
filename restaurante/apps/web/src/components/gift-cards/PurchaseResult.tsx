"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CheckIcon, ClockIcon, CloseIcon } from "@/components/icons";
import { FormError } from "@/components/events/ui";
import { useSite } from "@/components/SiteProvider";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, ApiError, errorMessage } from "@/lib/api";
import { eventDate } from "@/lib/events";
import { cx } from "@/lib/format";
import { GiftCardVisual } from "./GiftCardVisual";

type Purchase = {
  id: string;
  status: "PENDING_PAYMENT" | "ACTIVE" | "REDEEMED" | "CANCELLED";
  amount: number;
  recipientName: string;
  recipientEmail: string | null;
  purchaserEmail: string;
  sendAt: string | null;
  deliveredAt: string | null;
  code: string | null;
};

/** Resultado de la compra al volver de la pasarela. Consulta cada 4 s mientras el pago está pendiente. */
export function PurchaseResult() {
  const { lang, t, href } = useI18n();
  const { site } = useSite();
  const params = useSearchParams();
  const id = params.get("compra") ?? "";
  const token = params.get("token") ?? "";
  const tx = params.get("id") ?? params.get("payment_id") ?? "";
  const r = t.giftCards.result;
  const [p, setP] = useState<Purchase | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!/^[0-9a-f-]{36}$/.test(id) || !token) return setMissing(true);
    try {
      setP(await api<Purchase>(`/gift-cards/purchases/${id}?${new URLSearchParams({ token, ...(tx ? { tx } : {}) })}`));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true);
      else setError(errorMessage(e));
    }
  }, [id, token, tx]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (p?.status !== "PENDING_PAYMENT") return;
    let n = 0;
    const iv = setInterval(() => (++n > 30 ? clearInterval(iv) : void load()), 4000);
    return () => clearInterval(iv);
  }, [p?.status, load]);

  const body = (() => {
    if (missing) return <p>{r.notFound}</p>;
    if (!p) return error ? <FormError message={error} /> : <p aria-busy="true" className="text-muted">{r.loading}</p>;
    const active = p.status === "ACTIVE" || p.status === "REDEEMED";
    const s = active
      ? { tone: "ok", Icon: CheckIcon, title: r.active }
      : p.status === "CANCELLED"
        ? { tone: "danger", Icon: CloseIcon, title: r.cancelled }
        : { tone: "warn", Icon: ClockIcon, title: r.pending };
    const detail = active
      ? p.recipientEmail
        ? p.sendAt && !p.deliveredAt
          ? fill(r.scheduled, { email: p.recipientEmail, date: eventDate(p.sendAt, lang, { day: "numeric", month: "long" }) })
          : fill(r.sent, { email: p.recipientEmail })
        : fill(r.self, { email: p.purchaserEmail })
      : p.status === "CANCELLED"
        ? r.cancelledText
        : r.pendingText;
    return (
      <>
        <div role="status" aria-live="polite" className="flex items-start gap-4">
          <span className={cx("grid h-12 w-12 shrink-0 place-items-center rounded-full", s.tone === "ok" ? "bg-ok/12 text-ok" : s.tone === "danger" ? "bg-danger/10 text-danger" : "bg-oro/20")}>
            <s.Icon className={cx("h-6 w-6", s.tone === "warn" && "animate-pulse")} />
          </span>
          <div>
            <h1 className="h-display text-3xl">{s.title}</h1>
            <p className="mt-2 leading-relaxed text-muted">{detail}</p>
          </div>
        </div>
        <GiftCardVisual className="mt-8" restaurant={site.name} label={t.giftCards.cardLabel} amount={p.amount} to={p.recipientName} code={p.code ?? undefined} />
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={href("/tarjetas-regalo")} className="btn-primary">{p.status === "CANCELLED" ? r.retry : r.another}</Link>
          <Link href={href("/eventos")} className="btn-ghost">{t.nav.events}</Link>
        </div>
      </>
    );
  })();

  return <div className="container-x py-14 lg:py-20"><div className="card mx-auto max-w-xl p-6 sm:p-10">{body}</div></div>;
}
