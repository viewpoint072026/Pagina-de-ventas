"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { ConsentCheck, FormError, FormField, PaymentPicker } from "@/components/events/ui";
import { WhatsAppIcon } from "@/components/icons";
import { useSite } from "@/components/SiteProvider";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { coverage, MAX_ADDRESSES, type Address } from "@/lib/account";
import { api, ApiError, errorMessage } from "@/lib/api";
import { runPaymentAction, type PaymentAction, type PaymentMethod } from "@/lib/events";
import { cx, formatCop } from "@/lib/format";
import { formatTime } from "@/lib/hours";
import { newKey, orderWhen, whatsappOrder, type OrderOptions, type OrderSlots, type OrderType } from "@/lib/orders";
import { whatsappHref } from "@/lib/site";
import { CartLines } from "./CartLines";
import { useCart } from "./CartProvider";
import { Totals } from "./Totals";
import { quoteBody, useQuote, type QuoteExtras } from "./useQuote";

type Created = { number: string; token: string; status: string; action: PaymentAction };

/** Pago en una sola página: entrega, hora, datos, propina y medio de pago, con el total siempre calculado por la API. */
export function Checkout({ options }: { options: OrderOptions }) {
  const { lang, t, href } = useI18n();
  const o = t.orders;
  const { site } = useSite();
  const router = useRouter();
  const { cart, ready, count, update, fit, clear } = useCart();
  const [form, setForm] = useState({ name: "", email: "", phone: "", line1: "", line2: "", notes: "" });
  const [scheduled, setScheduled] = useState<string | null>(null);
  const [slots, setSlots] = useState<OrderSlots | null>(null);
  const [tip, setTip] = useState<{ percent: number } | { amount: string }>({ percent: 0 });
  const [coupon, setCoupon] = useState("");
  const [giftCard, setGiftCard] = useState("");
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const key = useRef<string | null>(null);
  const { user, loading: authLoading } = useAuth();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [saveAddress, setSaveAddress] = useState(false);

  useEffect(() => {
    if (ready) fit(options);
  }, [ready, fit, options]);

  const location = options.locations.find((l) => l.slug === cart.location) ?? options.locations[0];
  const delivery = cart.type === "DELIVERY";
  const zone = delivery ? location.zones.find((z) => z.id === cart.zoneId) : undefined;

  // Con la sesión abierta, los datos y las direcciones de la cuenta ya vienen puestos (sin pisar lo escrito).
  useEffect(() => {
    if (!user) return setAddresses(null);
    setForm((f) => ({ ...f, name: f.name || `${user.firstName} ${user.lastName}`, email: f.email || user.email, phone: f.phone || (user.phone ?? "") }));
    let alive = true;
    api<Address[]>("/me/addresses").then((a) => alive && setAddresses(a)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [user]);

  const applyAddress = useCallback((a: Address, at: NonNullable<ReturnType<typeof coverage>>) => {
    update({ type: "DELIVERY", ...at });
    setForm((f) => ({ ...f, name: a.fullName, phone: a.phone, line1: a.line1, line2: a.line2 ?? "", notes: a.notes ?? "" }));
  }, [update]);

  // Propone una sola vez la dirección guardada que sirve para la sede (y el barrio, si ya se eligió).
  const suggested = useRef(false);
  useEffect(() => {
    if (!ready || !addresses || !cart.location || suggested.current) return;
    suggested.current = true;
    if (cart.type !== "DELIVERY" || form.line1) return;
    const here = options.locations.filter((l) => l.slug === cart.location);
    for (const a of addresses) {
      const at = coverage(a, here);
      if (at && (!cart.neighborhood || at.neighborhood === cart.neighborhood)) return applyAddress(a, at);
    }
  }, [ready, addresses, cart.location, cart.type, cart.neighborhood, form.line1, options.locations, applyAddress]);

  // Horas disponibles: cambian con la sede, el tipo de pedido y la zona.
  useEffect(() => {
    if (!ready || !cart.location) return;
    let alive = true;
    const q = new URLSearchParams({ location: cart.location, type: cart.type, ...(cart.type === "DELIVERY" && cart.zoneId ? { zoneId: cart.zoneId } : {}) });
    api<OrderSlots>(`/orders/slots?${q}`)
      .then((s) => {
        if (!alive) return;
        setSlots(s);
        const all = s.days.flatMap((d) => d.slots.map((x) => x.at));
        // Conserva la hora elegida si sigue disponible; con la cocina cerrada, propone la primera.
        setScheduled((at) => (at && all.includes(at) ? at : s.asap ? null : (all[0] ?? null)));
      })
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [ready, cart.location, cart.type, cart.zoneId]);

  const extras: QuoteExtras = {
    scheduledFor: scheduled ?? undefined,
    coupon: coupon || undefined,
    giftCard: giftCard || undefined,
    ...("percent" in tip ? { tipPercent: tip.percent } : { tip: Math.min(500_000, Number(tip.amount.replace(/\D/g, "")) || 0) }),
  };
  const { quote, stale, error: quoteError, reload } = useQuote(slots ? cart : { ...cart, lines: [] }, extras);
  const problem = (code: string) => quote?.problems.find((p) => p.code === code)?.message;
  const methods = quote?.paymentMethods ?? options.paymentMethods;
  const chosen = methods.find((x) => x.method === method && x.available) ?? null;

  if (leaving) return <div className="container-x py-24 text-center"><p role="status" className="h-display text-2xl">{t.payments.redirecting}</p></div>;
  if (!ready) return <div className="container-x py-12"><div className="skeleton h-96" /></div>;
  if (!count) {
    return (
      <div className="container-x py-20 text-center">
        <p className="h-display text-3xl">{o.emptyTitle}</p>
        <p className="mt-3 text-muted">{o.empty}</p>
        <Link href={href("/pedidos")} className="btn-primary mt-6">{o.seeMenu}</Link>
      </div>
    );
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const day = slots?.days.find((d) => d.slots.some((s) => s.at === scheduled));
  const dayLabel = (ymd: string) => orderWhen(`${ymd}T12:00:00-05:00`, lang, { weekday: "long", day: "numeric", month: "short" });

  const wa = whatsappHref(
    location.whatsapp ?? site.whatsapp,
    whatsappOrder(o.whatsapp, {
      type: cart.type,
      location: location.name,
      neighborhood: cart.neighborhood,
      address: [form.line1, form.line2].filter(Boolean).join(", "),
      when: scheduled ? orderWhen(scheduled, lang) : o.asap,
      name: form.name,
      lines: cart.lines.map((l, i) => ({ quantity: l.quantity, name: quote?.lines[i]?.name ?? l.name, options: quote?.lines[i]?.options ?? l.optionNames, notes: l.notes })),
      total: formatCop(quote?.total ?? cart.lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0)),
    }),
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!quote || stale) return;
    if (quote.problems.length) return setError(quote.problems[0].message);
    if (quote.due > 0 && !chosen) return setError(o.chooseMethod);
    setBusy(true);
    key.current ??= newKey();
    try {
      const r = await api<Created>("/orders", {
        method: "POST",
        json: {
          ...quoteBody(cart, extras, lang),
          name: form.name,
          email: form.email,
          phone: form.phone,
          notes: form.notes || undefined,
          ...(delivery && { line1: form.line1, line2: form.line2 || undefined, neighborhood: cart.neighborhood }),
          method: quote.due > 0 ? chosen!.method : undefined,
          expectedTotal: quote.total,
          idempotencyKey: key.current,
          acceptTerms: accept,
        },
      });
      const url = `${href("/pedidos/seguimiento")}?pedido=${encodeURIComponent(r.number)}&token=${encodeURIComponent(r.token)}`;
      setLeaving(true);
      if (delivery && canSave && saveAddress) {
        // El pedido ya está hecho: si la dirección no se guarda, no pasa nada.
        const department = site.locations.find((l) => l.slug === location.slug)?.department ?? location.city;
        await api("/me/addresses", { method: "POST", json: { label: addresses?.length ? form.line1.slice(0, 40) : t.account.checkout.defaultLabel, fullName: form.name, phone: form.phone, line1: form.line1, line2: form.line2, neighborhood: cart.neighborhood, city: location.city, department, notes: form.notes } }).catch(() => {});
      }
      clear();
      if (r.action.type === "none") return router.replace(url);
      // Si la persona vuelve atrás desde la pasarela, llega a su pedido (y puede reintentar el pago).
      window.history.replaceState(null, "", url);
      runPaymentAction(r.action);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
      // Sin respuesta, el pedido pudo quedar creado: se repite con la misma llave para no duplicarlo.
      if (!(err instanceof ApiError && err.status === 0)) key.current = null;
      reload();
    }
  };

  const same = (x: string | null, y: string) => (x ?? "").trim().toLowerCase() === y.trim().toLowerCase();
  const picked = addresses?.find((a) => same(a.line1, form.line1) && same(a.line2, form.line2) && a.city === location.city && same(a.neighborhood, cart.neighborhood ?? ""));
  const canSave = Boolean(user && addresses && addresses.length < MAX_ADDRESSES && form.line1.trim() && cart.neighborhood && !picked);

  const tipChoices = [0, ...new Set([5, options.suggestedTipPercent].filter((n) => n > 0))].sort((a, b) => a - b);

  return (
    <form onSubmit={submit} className="container-x grid grid-cols-1 gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 lg:py-12">
      <div className="space-y-8">
        {!user && !authLoading && (
          <p className="rounded-card bg-surface-2/60 px-4 py-3 text-sm">
            <Link href={`${href("/ingresar")}?next=${encodeURIComponent(href("/pedidos/pagar"))}`} className="font-semibold underline underline-offset-2">{t.account.checkout.signIn}</Link> {t.account.checkout.signInText}
          </p>
        )}
        <Step n={1} title={delivery ? o.whereDelivery : o.wherePickup}>
          <div className="flex gap-1 rounded-btn bg-surface-2 p-1" role="group" aria-label={o.how}>
            {(["DELIVERY", "PICKUP"] as OrderType[]).map((x) => (
              <button key={x} type="button" disabled={x === "DELIVERY" ? !options.delivery || !location.zones.length : !options.pickup} aria-pressed={cart.type === x} onClick={() => update({ type: x })} className={cx("h-10 flex-1 rounded-btn text-sm font-semibold disabled:opacity-40", cart.type === x ? "segment-on" : "text-muted")}>
                {x === "DELIVERY" ? o.delivery : o.pickup}
              </button>
            ))}
          </div>
          {options.locations.length > 1 && (
            <FormField label={o.location}>
              {(id) => (
                <select id={id} className="field" value={location.slug} onChange={(e) => { update({ location: e.target.value, zoneId: null, neighborhood: null }); fit(options); }}>
                  {options.locations.map((l) => <option key={l.slug} value={l.slug}>{l.name} · {l.city}</option>)}
                </select>
              )}
            </FormField>
          )}
          {delivery ? (
            <>
              {addresses && addresses.length > 0 && (
                <FormField label={t.account.checkout.saved}>
                  {(id) => (
                    <select
                      id={id}
                      className="field"
                      value={picked?.id ?? ""}
                      onChange={(e) => {
                        const a = addresses.find((x) => x.id === e.target.value);
                        const at = a && coverage(a, options.locations, cart.location);
                        if (a && at) applyAddress(a, at);
                        else if (!a) setForm({ ...form, line1: "", line2: "", notes: "" });
                      }}
                    >
                      <option value="">{t.account.checkout.other}</option>
                      {addresses.map((a) => <option key={a.id} value={a.id} disabled={!coverage(a, options.locations)}>{a.label} · {a.line1}{a.neighborhood ? `, ${a.neighborhood}` : ""}</option>)}
                    </select>
                  )}
                </FormField>
              )}
              <FormField label={o.neighborhood} hint={zone ? `${zone.name} · ${fill(o.eta, { n: String(zone.etaMinutes) })}` : o.neighborhoodHint}>
                {(id, by) => (
                  <select
                    id={id}
                    aria-describedby={by}
                    required
                    className="field"
                    value={cart.zoneId ? `${cart.zoneId}|${cart.neighborhood}` : ""}
                    onChange={(e) => {
                      const [zoneId, neighborhood] = e.target.value.split("|");
                      update({ zoneId: zoneId || null, neighborhood: neighborhood || null });
                    }}
                  >
                    <option value="">{o.chooseNeighborhood}</option>
                    {location.zones.map((z) => (
                      <optgroup key={z.id} label={`${z.name} · ${z.fee ? formatCop(z.fee) : o.free}`}>
                        {z.neighborhoods.map((n) => <option key={n} value={`${z.id}|${n}`}>{n}</option>)}
                      </optgroup>
                    ))}
                  </select>
                )}
              </FormField>
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label={o.address}>{(id) => <input id={id} required minLength={5} maxLength={160} autoComplete="address-line1" placeholder={o.addressPlaceholder} className="field" value={form.line1} onChange={set("line1")} />}</FormField>
                <FormField label={o.address2}>{(id) => <input id={id} maxLength={120} autoComplete="address-line2" placeholder={o.address2Placeholder} className="field" value={form.line2} onChange={set("line2")} />}</FormField>
              </div>
              {canSave && (
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]" /> {t.account.checkout.save}
                </label>
              )}
            </>
          ) : (
            <p className="rounded-card bg-surface-2/60 px-4 py-3 text-sm">{location.address}{location.neighborhood ? `, ${location.neighborhood}` : ""} · {location.city}</p>
          )}
          <FormError message={problem("module") ?? problem("minOrder") ?? null} />
        </Step>

        <Step n={2} title={o.when}>
          {!slots ? (
            <div className="skeleton h-12" />
          ) : (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                <Radio name="when" checked={!scheduled} disabled={!slots.asap} onChange={() => setScheduled(null)} label={o.asap} hint={slots.asap ? fill(o.eta, { n: String(slots.minutes) }) : o.kitchenClosed} />
                <Radio name="when" checked={Boolean(scheduled)} disabled={!slots.days.length} onChange={() => setScheduled(slots.days[0].slots[0].at)} label={o.schedule} hint={o.scheduleHint} />
              </div>
              {scheduled && day && (
                <div className="grid grid-cols-2 gap-3">
                  <FormField label={o.day}>
                    {(id) => <select id={id} className="field" value={day.date} onChange={(e) => setScheduled(slots.days.find((d) => d.date === e.target.value)!.slots[0].at)}>{slots.days.map((d) => <option key={d.date} value={d.date}>{dayLabel(d.date)}</option>)}</select>}
                  </FormField>
                  <FormField label={o.time}>
                    {(id) => <select id={id} className="field" value={scheduled} onChange={(e) => setScheduled(e.target.value)}>{day.slots.map((s) => <option key={s.at} value={s.at}>{formatTime(s.time, lang)}</option>)}</select>}
                  </FormField>
                </div>
              )}
              <FormError message={problem("schedule") ?? null} />
            </>
          )}
        </Step>

        <Step n={3} title={o.yourDetails}>
          <FormField label={o.name}>{(id) => <input id={id} required minLength={2} maxLength={80} autoComplete="name" className="field" value={form.name} onChange={set("name")} />}</FormField>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label={o.phone}>{(id) => <input id={id} type="tel" required inputMode="tel" autoComplete="tel" placeholder="300 123 4567" className="field" value={form.phone} onChange={set("phone")} />}</FormField>
            <FormField label={o.email} hint={o.emailHint}>{(id, by) => <input id={id} aria-describedby={by} type="email" required autoComplete="email" className="field" value={form.email} onChange={set("email")} />}</FormField>
          </div>
          <FormField label={o.notes}>{(id) => <textarea id={id} maxLength={400} rows={2} placeholder={delivery ? o.notesPlaceholder : o.notesPlaceholderPickup} className="field-area min-h-20" value={form.notes} onChange={set("notes")} />}</FormField>
        </Step>

        <Step n={4} title={o.tipTitle}>
          <p className="-mt-2 text-sm text-muted">{o.tipText}</p>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={o.tipTitle}>
            {tipChoices.map((n) => {
              const on = "percent" in tip && tip.percent === n;
              return <button key={n} type="button" aria-pressed={on} onClick={() => setTip({ percent: n })} className={cx("h-11 rounded-btn border px-4 text-sm font-semibold", on ? "border-fg bg-fg text-bg" : "border-line bg-surface hover:border-fg/40")}>{n === 0 ? o.noTip : `${n} %`}</button>;
            })}
            <label className="flex items-center gap-2 text-sm">
              <span className="sr-only">{o.otherTip}</span>
              <input inputMode="numeric" placeholder={o.otherTip} className="field h-11 w-36" value={"amount" in tip ? tip.amount : ""} onChange={(e) => setTip(e.target.value ? { amount: e.target.value.replace(/\D/g, "") } : { percent: 0 })} />
            </label>
          </div>
        </Step>

        <Step n={5} title={o.payment}>
          <CodeField label={o.coupon} value={coupon} onApply={setCoupon} ok={quote?.coupon && !stale ? (quote.firstOrderOnly ? o.couponFirst : o.couponOk) : null} error={problem("coupon")} />
          {options.giftCards && (
            <CodeField label={o.giftCard} placeholder="CL-XXXX-XXXX-XXXX" value={giftCard} onApply={setGiftCard} ok={quote?.giftCard && !stale ? fill(o.giftCardOk, { amount: formatCop(quote.giftCard.amount), left: formatCop(quote.giftCard.balance - quote.giftCard.amount) }) : null} error={problem("giftCard")} />
          )}
          {quote?.due === 0 ? (
            <p className="rounded-card bg-ok/10 px-4 py-3 text-sm font-semibold text-ok">{o.coveredByGift}</p>
          ) : methods.length ? (
            <PaymentPicker options={methods} value={chosen?.method ?? null} onChange={setMethod} legend={o.method} cod={{ label: delivery ? o.cod : o.codPickup, description: o.codText }} />
          ) : (
            <p className="text-sm text-muted">{o.noMethods}</p>
          )}
          {chosen && chosen.method !== "COD" && <p className="text-[13px] text-muted">{t.payments.secure}</p>}
        </Step>
      </div>

      <aside aria-labelledby="resumen" className="lg:self-start lg:sticky lg:top-28">
        <div className="card p-5 sm:p-6">
          <div className="mb-5 flex items-baseline justify-between gap-3">
            <h2 id="resumen" className="h-display text-2xl">{o.yourOrder}</h2>
            <Link href={href("/pedidos")} className="text-[13px] font-semibold underline underline-offset-2">{o.addMore}</Link>
          </div>
          <div className="lg:max-h-[38vh] lg:overflow-y-auto lg:pr-1"><CartLines quote={quote} /></div>
          {quote ? (
            <Totals delivery={delivery} className={cx("border-t border-line pt-4 transition-opacity", stale && "opacity-50")} values={{ ...quote, giftCard: quote.giftCard?.amount ?? 0 }} />
          ) : (
            !quoteError && <div className="skeleton h-28" />
          )}
          {quote?.freeDeliveryIn ? <p className="mt-2 text-[13px] text-muted">{fill(o.freeIn, { amount: formatCop(quote.freeDeliveryIn) })}</p> : null}
          <div className="mt-5 space-y-4">
            <ConsentCheck checked={accept} onChange={setAccept} before={o.accept} linkText={o.policy} href={href("/legal/privacidad")} />
            <FormError message={error ?? quoteError} />
            <button type="submit" disabled={busy || stale || !quote} className="btn-primary w-full">
              {busy ? o.sending : quote && quote.due > 0 && chosen && chosen.method !== "COD" ? fill(o.payNow, { total: formatCop(quote.due) }) : o.confirm}
            </button>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-outline h-auto min-h-12 w-full py-2 text-center whitespace-normal"><WhatsAppIcon className="h-4 w-4 shrink-0" /> {o.byWhatsapp}</a>
            <p className="text-[12px] leading-relaxed text-muted">{o.whatsappNote} {o.alcohol}</p>
          </div>
        </div>
      </aside>
    </form>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`paso-${n}`} className="space-y-5 border-b border-line pb-8 last:border-0">
      <h2 id={`paso-${n}`} className="flex items-center gap-3 text-lg font-semibold">
        <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-fg text-[13px] text-bg">{n}</span> {title}
      </h2>
      {children}
    </section>
  );
}

function Radio({ name, checked, disabled, onChange, label, hint }: { name: string; checked: boolean; disabled?: boolean; onChange: () => void; label: string; hint: string }) {
  return (
    <label className={cx("flex cursor-pointer items-start gap-3 rounded-card border px-4 py-3", checked ? "border-primary bg-primary/5" : "border-line bg-surface hover:border-fg/30", disabled && "cursor-not-allowed opacity-50")}>
      <input type="radio" name={name} checked={checked} disabled={disabled} onChange={onChange} className="mt-1 h-4 w-4 accent-[var(--color-primary)]" />
      <span><span className="block text-sm font-semibold">{label}</span><span className="block text-[13px] text-muted">{hint}</span></span>
    </label>
  );
}

/** Código que se aplica con un botón (cupón o tarjeta de regalo). */
function CodeField({ label, placeholder, value, onApply, ok, error }: { label: string; placeholder?: string; value: string; onApply: (v: string) => void; ok: string | null; error?: string }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState("");
  return (
    <FormField label={label} error={value ? error : undefined}>
      {(id, by) => (
        <>
          <div className="flex gap-2">
            <input
              id={id}
              aria-describedby={by}
              aria-invalid={Boolean(value && error)}
              className="field uppercase placeholder:normal-case"
              placeholder={placeholder}
              autoComplete="off"
              maxLength={40}
              readOnly={Boolean(value)}
              value={value || draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (draft.trim()) onApply(draft.trim());
              }}
            />
            {value ? (
              <button type="button" className="btn-ghost px-4" onClick={() => { onApply(""); setDraft(""); }}>{t.orders.remove}</button>
            ) : (
              <button type="button" className="btn-outline px-4" disabled={!draft.trim()} onClick={() => onApply(draft.trim())}>{t.orders.apply}</button>
            )}
          </div>
          {ok && value && !error && <p role="status" className="mt-1.5 text-[13px] text-ok">{ok}</p>}
        </>
      )}
    </FormField>
  );
}
