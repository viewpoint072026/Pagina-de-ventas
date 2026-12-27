"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CouponForm, Totals } from "@/components/cart/Summary";
import { Logo } from "@/components/layout/Logo";
import { useAuth } from "@/components/store/auth";
import { useCart } from "@/components/store/cart";
import { useQuote } from "@/components/store/useQuote";
import { CheckIcon, ShieldIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop } from "@/lib/format";
import { DEPARTMENTS, DOCUMENT_TYPES } from "@/lib/site";
import type { Address, Order, PaymentAction, PaymentMethod, PaymentOption, ShippingMethod } from "@/lib/types";

type Form = {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  documentType: string;
  documentNumber: string;
  line1: string;
  line2: string;
  city: string;
  department: string;
  postalCode: string;
  notes: string;
};
const EMPTY: Form = { email: "", firstName: "", lastName: "", phone: "", documentType: "CC", documentNumber: "", line1: "", line2: "", city: "", department: "", postalCode: "", notes: "" };
const PHONE = /^(\+?57)?\s?(3\d{9}|60\d{8})$/;

function validate(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Escribe un correo válido";
  if (!f.firstName.trim()) e.firstName = "Escribe tu nombre";
  if (!f.lastName.trim()) e.lastName = "Escribe tus apellidos";
  if (!PHONE.test(f.phone.replace(/[\s-]/g, ""))) e.phone = "Celular de 10 dígitos (ej. 3001234567)";
  if (f.documentNumber && !/^[0-9A-Za-z-]{5,20}$/.test(f.documentNumber)) e.documentNumber = "Documento inválido";
  if (f.line1.trim().length < 5) e.line1 = "Escribe la dirección completa";
  if (f.city.trim().length < 2) e.city = "Escribe la ciudad o municipio";
  if (!f.department) e.department = "Elige el departamento";
  if (f.postalCode && !/^\d{6}$/.test(f.postalCode)) e.postalCode = "Código postal de 6 dígitos";
  return e;
}

/** Envía el formulario de pago (PayU) o redirige a la pasarela. */
function runPayment(action: PaymentAction) {
  if (action.type === "redirect") {
    window.location.assign(action.url);
    return true;
  }
  if (action.type === "form") {
    const form = document.createElement("form");
    form.method = "POST";
    form.action = action.url;
    for (const [k, v] of Object.entries(action.fields)) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = k;
      input.value = v;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
    return true;
  }
  return false;
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line py-8 first:pt-0">
      <h2 className="mb-6 flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[0.2em]">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-[11px] text-paper">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user } = useAuth();
  const cart = useCart();
  const [f, setF] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [shipping, setShipping] = useState<ShippingMethod>("STANDARD");
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const [payments, setPayments] = useState<PaymentOption[] | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [saveAddress, setSaveAddress] = useState(true);
  const [terms, setTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const { quote, loading } = useQuote({ shippingMethod: shipping, city: f.city });

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setF((x) => ({ ...x, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  // Datos de la cuenta y dirección predeterminada.
  useEffect(() => {
    if (!user) return;
    setF((x) => ({ ...x, email: x.email || user.email, firstName: x.firstName || user.firstName, lastName: x.lastName || user.lastName, phone: x.phone || (user.phone ?? "") }));
    api<Address[]>("/me/addresses")
      .then((list) => {
        setAddresses(list);
        const d = list.find((a) => a.isDefault);
        if (d) applyAddress(d);
      })
      .catch(() => {});
  }, [user]);

  const total = quote?.total;
  useEffect(() => {
    if (!total) return;
    api<{ payments: PaymentOption[] }>(`/checkout/options?total=${total}`)
      .then((r) => {
        setPayments(r.payments);
        setPayment((cur) => (cur && r.payments.some((p) => p.method === cur && p.available) ? cur : (r.payments.find((p) => p.available)?.method ?? null)));
      })
      .catch(() => setPayments([]));
  }, [total]);

  useEffect(() => {
    if (quote && quote.shippingMethod !== shipping) setShipping(quote.shippingMethod);
  }, [quote, shipping]);

  function applyAddress(a: Address) {
    const [first, ...rest] = a.fullName.split(" ");
    setF((x) => ({ ...x, line1: a.line1, line2: a.line2 ?? "", city: a.city, department: a.department, postalCode: a.postalCode ?? "", notes: a.notes ?? "", phone: x.phone || a.phone, firstName: x.firstName || first, lastName: x.lastName || rest.join(" ") }));
    setSaveAddress(false);
  }

  const issues = useMemo(() => quote?.lines.filter((l) => l.issue) ?? [], [quote]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const v = validate(f);
    setErrors(v);
    if (Object.keys(v).length) {
      setFormError("Revisa los campos marcados");
      document.querySelector("[aria-invalid=true]")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!payment) return setFormError("Elige un método de pago");
    if (!terms) return setFormError("Debes aceptar los términos y condiciones");
    if (issues.length) return setFormError("Hay productos sin stock suficiente en tu carrito");
    setSubmitting(true);
    try {
      const r = await api<{ order: Order; token: string; payment: PaymentAction }>("/orders", {
        method: "POST",
        json: {
          items: cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
          customer: { email: f.email, firstName: f.firstName, lastName: f.lastName, phone: f.phone.replace(/[\s-]/g, ""), documentType: f.documentNumber ? f.documentType : undefined, documentNumber: f.documentNumber || undefined },
          address: { line1: f.line1, line2: f.line2 || undefined, city: f.city, department: f.department, postalCode: f.postalCode || undefined, notes: f.notes || undefined },
          shippingMethod: shipping,
          paymentMethod: payment,
          couponCode: cart.couponCode || undefined,
          saveAddress: user ? saveAddress : undefined,
          acceptTerms: true,
        },
      });
      sessionStorage.setItem(`order:${r.order.number}`, r.token);
      cart.clear();
      if (!runPayment(r.payment)) router.replace(`/checkout/resultado?pedido=${encodeURIComponent(r.order.number)}&token=${encodeURIComponent(r.token)}`);
    } catch (err) {
      setFormError(errorMessage(err));
      setSubmitting(false);
    }
  };

  if (cart.ready && !cart.lines.length && !submitting) {
    return (
      <div className="container-x py-28 text-center">
        <h1 className="text-3xl font-semibold">No hay productos para pagar</h1>
        <Link href="/tienda" className="btn-primary mt-8">
          Ir a la tienda
        </Link>
      </div>
    );
  }

  const field = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={`co-${k}`}>
        {label}
      </label>
      <input id={`co-${k}`} className={cx("field", errors[k] && "border-sale")} value={f[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} {...props} />
      {errors[k] && <p className="error-text">{errors[k]}</p>}
    </div>
  );

  return (
    <div className="container-x pt-10">
      <div className="mb-10 flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Finalizar compra</h1>
        <p className="hidden items-center gap-2 text-xs text-mute sm:flex">
          <ShieldIcon className="h-4 w-4" /> Conexión segura
        </p>
      </div>
      <form onSubmit={submit} noValidate className="grid gap-12 lg:grid-cols-[1fr_420px]">
        <div>
          {!user && (
            <p className="mb-8 border border-line bg-white px-5 py-4 text-sm">
              ¿Ya tienes cuenta?{" "}
              <Link href="/ingresar?next=/checkout" className="font-semibold underline underline-offset-4">
                Inicia sesión
              </Link>{" "}
              para usar tus direcciones guardadas. También puedes comprar como invitado.
            </p>
          )}
          <Step n={1} title="Datos personales">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">{field("email", "Correo electrónico", { type: "email", autoComplete: "email", maxLength: 254 })}</div>
              {field("firstName", "Nombre", { autoComplete: "given-name", maxLength: 60 })}
              {field("lastName", "Apellidos", { autoComplete: "family-name", maxLength: 60 })}
              {field("phone", "Celular", { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "300 123 4567", maxLength: 16 })}
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <div>
                  <label className="label" htmlFor="co-docType">
                    Documento
                  </label>
                  <select id="co-docType" className="field px-2" value={f.documentType} onChange={set("documentType")}>
                    {DOCUMENT_TYPES.map((d) => (
                      <option key={d.value} value={d.value} title={d.label}>
                        {d.value}
                      </option>
                    ))}
                  </select>
                </div>
                {field("documentNumber", "Número (opcional)", { inputMode: "numeric", maxLength: 20 })}
              </div>
            </div>
            <p className="mt-3 text-xs text-mute">Usamos tus datos solo para gestionar el pedido, según nuestra política de privacidad (Ley 1581 de 2012).</p>
          </Step>

          <Step n={2} title="Dirección de entrega">
            {addresses.length > 0 && (
              <div className="mb-6 grid gap-2 sm:grid-cols-2">
                {addresses.map((a) => (
                  <button type="button" key={a.id} onClick={() => applyAddress(a)} className={cx("border bg-white p-4 text-left text-xs transition-colors hover:border-ink", f.line1 === a.line1 && f.city === a.city ? "border-ink" : "border-line")}>
                    <p className="font-semibold">{a.label}</p>
                    <p className="mt-1 text-mute">
                      {a.line1}
                      {a.line2 ? `, ${a.line2}` : ""} · {a.city}, {a.department}
                    </p>
                  </button>
                ))}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">{field("line1", "Dirección", { autoComplete: "address-line1", placeholder: "Calle 93 # 11-27", maxLength: 120 })}</div>
              <div className="sm:col-span-2">{field("line2", "Apartamento, torre, barrio (opcional)", { autoComplete: "address-line2", maxLength: 120 })}</div>
              {field("city", "Ciudad o municipio", { autoComplete: "address-level2", maxLength: 80 })}
              <div>
                <label className="label" htmlFor="co-department">
                  Departamento
                </label>
                <select id="co-department" className={cx("field", errors.department && "border-sale")} value={f.department} onChange={set("department")} aria-invalid={Boolean(errors.department)}>
                  <option value="">Selecciona…</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                {errors.department && <p className="error-text">{errors.department}</p>}
              </div>
              {field("postalCode", "Código postal (opcional)", { inputMode: "numeric", maxLength: 6, autoComplete: "postal-code" })}
              <div>
                <label className="label" htmlFor="co-notes">
                  Indicaciones (opcional)
                </label>
                <input id="co-notes" className="field" value={f.notes} onChange={set("notes")} maxLength={300} placeholder="Portería, horario…" />
              </div>
            </div>
            {user && addresses.every((a) => a.line1 !== f.line1) && (
              <label className="mt-4 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="h-4 w-4 accent-ink" /> Guardar esta dirección en mi cuenta
              </label>
            )}
          </Step>

          <Step n={3} title="Método de envío">
            <div className="grid gap-3">
              {(quote?.shippingOptions ?? []).map((o) => (
                <label key={o.method} className={cx("flex cursor-pointer items-center justify-between gap-4 border bg-white p-4 transition-colors", shipping === o.method ? "border-ink" : "border-line", !o.available && "cursor-not-allowed opacity-50")}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="shipping" className="h-4 w-4 accent-ink" disabled={!o.available} checked={shipping === o.method} onChange={() => setShipping(o.method)} />
                    <span>
                      <span className="block text-sm font-semibold">{o.label}</span>
                      <span className="block text-xs text-mute">{o.available ? o.description : "No disponible para esta ciudad"}</span>
                    </span>
                  </span>
                  <span className="text-sm font-semibold">{o.cost ? formatCop(o.cost) : "Gratis"}</span>
                </label>
              ))}
              {!quote && <div className="skeleton h-32" />}
            </div>
          </Step>

          <Step n={4} title="Método de pago">
            {payments === null ? (
              <div className="skeleton h-32" />
            ) : payments.length === 0 ? (
              <p className="border border-sale/40 bg-sale/5 p-4 text-sm text-sale">No hay métodos de pago configurados en este momento. Escríbenos para completar tu compra.</p>
            ) : (
              <div className="grid gap-3">
                {payments.map((p) => (
                  <label key={p.method} className={cx("flex cursor-pointer items-start gap-3 border bg-white p-4 transition-colors", payment === p.method ? "border-ink" : "border-line", !p.available && "cursor-not-allowed opacity-50")}>
                    <input type="radio" name="payment" className="mt-0.5 h-4 w-4 accent-ink" disabled={!p.available} checked={payment === p.method} onChange={() => setPayment(p.method)} />
                    <span className="flex-1">
                      <span className="block text-sm font-semibold">{p.label}</span>
                      <span className="block text-xs text-mute">{p.available ? p.description : p.reason}</span>
                      {payment === p.method && p.online && <span className="mt-2 block text-xs">Al confirmar te llevaremos a la página segura de {p.label} para completar el pago.</span>}
                    </span>
                  </label>
                ))}
              </div>
            )}
            <p className="mt-4 flex items-center gap-2 text-xs text-mute">
              <ShieldIcon className="h-4 w-4" /> Nunca vemos ni guardamos los datos de tu tarjeta: el pago se procesa en la pasarela.
            </p>
          </Step>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="border border-line bg-white p-6">
            <p className="mb-5 text-[12px] font-semibold uppercase tracking-[0.2em]">Resumen del pedido</p>
            <ul className="mb-6 max-h-72 space-y-4 overflow-y-auto pr-1">
              {cart.lines.map((l) => {
                const q = quote?.lines.find((x) => x.variantId === l.variantId);
                return (
                  <li key={l.variantId} className="flex gap-3">
                    <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden bg-bone">
                      {l.image && <Image src={l.image} alt="" fill sizes="64px" className="object-cover" />}
                      <span className="absolute -right-0 -top-0 flex h-5 min-w-5 items-center justify-center bg-ink px-1 text-[10px] font-bold text-paper">{l.quantity}</span>
                    </div>
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="line-clamp-1 font-medium">{l.name}</p>
                      <p className="text-mute">
                        {l.color} · {l.size}
                      </p>
                      {q?.issue && <p className="font-semibold text-sale">{q.issue === "unavailable" ? "No disponible" : `Solo quedan ${q.stock}`}</p>}
                    </div>
                    <p className="text-xs font-semibold tabular-nums">{formatCop((q?.unitPrice ?? l.price) * l.quantity)}</p>
                  </li>
                );
              })}
            </ul>
            <CouponForm quote={quote} />
            <div className="mt-6">
              <Totals quote={quote} loading={loading} />
            </div>
            <label className="mt-6 flex items-start gap-2 text-xs">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 h-4 w-4 accent-ink" />
              <span>
                Acepto los{" "}
                <Link href="/legal/terminos" target="_blank" className="underline">
                  términos y condiciones
                </Link>{" "}
                y la{" "}
                <Link href="/legal/privacidad" target="_blank" className="underline">
                  política de privacidad
                </Link>
                .
              </span>
            </label>
            {formError && (
              <p role="alert" className="mt-4 text-sm text-sale">
                {formError}
              </p>
            )}
            <button disabled={submitting || !quote || !payment} className="btn-primary mt-5 w-full">
              {submitting ? "Procesando…" : payment && payment !== "COD" ? `Pagar ${quote ? formatCop(quote.total) : ""}` : "Confirmar pedido"}
            </button>
            <ul className="mt-5 space-y-1.5 text-[11px] text-mute">
              {["Cambios gratis por 30 días", "Derecho de retracto de 5 días hábiles", "Factura electrónica a tu correo"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckIcon className="h-3.5 w-3.5" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-6 flex justify-center opacity-60">
            <Logo />
          </div>
        </aside>
      </form>
    </div>
  );
}
