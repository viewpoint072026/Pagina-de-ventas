"use client";

import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, Toggle, useAdminData, useDebounced, useToast } from "@/components/admin/ui";
import { CloseIcon, PlusIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop, formatDay } from "@/lib/format";

type Status = "PENDING_PAYMENT" | "ACTIVE" | "REDEEMED" | "CANCELLED";
type Card = {
  id: string; code: string; initialAmount: number; balance: number; purchaserName: string; purchaserEmail: string; recipientName: string; recipientEmail: string | null;
  message: string | null; status: Status; paymentMethod: string | null; sendAt: string | null; deliveredAt: string | null; paidAt: string | null; expiresAt: string | null;
  issuedByAdmin: boolean; isDemo: boolean; createdAt: string;
};
type CardDetail = Card & { transactions: { id: string; amount: number; balance: number; note: string | null; createdAt: string }[] };
type List = { items: Card[]; stats: { activeCount: number; outstanding: number; soldCount: number; soldAmount: number }; paymentMethods: { method: string; label: string; configured: boolean }[] };

const STATUS: Record<Status, { label: string; tone: "neutral" | "ok" | "warn" | "danger" }> = {
  PENDING_PAYMENT: { label: "Pago pendiente", tone: "warn" },
  ACTIVE: { label: "Activa", tone: "ok" },
  REDEEMED: { label: "Agotada", tone: "neutral" },
  CANCELLED: { label: "Anulada", tone: "danger" },
};
const expired = (c: Card) => c.status === "ACTIVE" && c.expiresAt && new Date(c.expiresAt) <= new Date();

export default function AdminGiftCards() {
  const [status, setStatus] = useState<Status | "">("");
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const params = new URLSearchParams({ ...(status ? { status } : {}), ...(dq ? { q: dq } : {}) });
  const { data, error, reload } = useAdminData<List>(`/admin/gift-cards?${params}`);
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const toast = useToast();
  const online = data?.paymentMethods.filter((m) => m.method !== "COD" && m.configured) ?? [];

  return (
    <>
      <AdminTitle
        title="Tarjetas de regalo"
        subtitle="Compras en línea, tarjetas vendidas en el restaurante y consumos. Vencen un año después de activarse (mínimo legal de la SIC)."
        actions={<button onClick={() => setCreating((v) => !v)} className="btn-primary btn-sm"><PlusIcon className="h-4 w-4" /> Vender en el restaurante</button>}
      />
      {data && online.length === 0 && <p className="mb-4 rounded-btn border border-oro/40 bg-oro/10 px-4 py-3 text-sm">No hay pasarelas configuradas: el sitio ofrece comprar por WhatsApp. Puedes registrar aquí las tarjetas que vendas en el restaurante.</p>}
      {data && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Activas", String(data.stats.activeCount)],
            ["Saldo por redimir", formatCop(data.stats.outstanding)],
            ["Vendidas", String(data.stats.soldCount)],
            ["Total vendido", formatCop(data.stats.soldAmount)],
          ].map(([k, v]) => (
            <div key={k} className="card p-5"><p className="text-[13px] text-muted">{k}</p><p className="h-display mt-1 text-2xl tabular-nums">{v}</p></div>
          ))}
        </div>
      )}
      {creating && <IssueForm onDone={(msg) => { setCreating(false); toast.show(msg); reload(); }} />}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input aria-label="Buscar" className="field sm:max-w-xs" placeholder="Código, nombre o correo" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Estado" className="field sm:max-w-[200px]" value={status} onChange={(e) => setStatus(e.target.value as Status | "")}>
          <option value="">Todos los estados</option>
          {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
        </select>
      </div>
      <ErrorBox message={error} />
      {!data ? (
        !error && <Loading />
      ) : data.items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-muted">No hay tarjetas con ese filtro.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line text-left text-[12px] text-muted">
              <tr><th className="px-5 py-3">Código</th><th className="px-3">Para</th><th className="px-3">De</th><th className="px-3">Saldo</th><th className="px-3">Vence</th><th className="px-5">Estado</th></tr>
            </thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.id} onClick={() => setSelected(c.id)} className="cursor-pointer border-b border-line last:border-0 hover:bg-surface-2/50">
                  <td className="px-5 py-3"><button className="font-mono text-[13px] font-semibold hover:underline">{c.code}</button>{c.isDemo && <span className="ml-2 text-[11px] text-muted">demo</span>}</td>
                  <td className="px-3 py-3">{c.recipientName}<p className="text-[12px] text-muted">{c.recipientEmail ?? "—"}</p></td>
                  <td className="px-3 py-3">{c.purchaserName}<p className="text-[12px] text-muted">{c.issuedByAdmin ? "En el restaurante" : c.paymentMethod ?? ""}</p></td>
                  <td className="px-3 py-3 tabular-nums">{formatCop(c.balance)}<p className="text-[12px] text-muted">de {formatCop(c.initialAmount)}</p></td>
                  <td className="px-3 py-3 whitespace-nowrap">{c.expiresAt ? formatDay(c.expiresAt, { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
                  <td className="px-5 py-3">{expired(c) ? <Badge tone="danger">Vencida</Badge> : <Badge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {selected && <CardDrawer id={selected} onClose={() => setSelected(null)} onChanged={(msg) => { toast.show(msg); reload(); }} />}
      {toast.node}
    </>
  );
}

function IssueForm({ onDone }: { onDone: (msg: string) => void }) {
  const [f, setF] = useState({ amount: "100000", purchaserName: "", purchaserEmail: "", recipientName: "", recipientEmail: "", message: "", sendEmail: true });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Panel title="Vender tarjeta en el restaurante" description="Cobra en caja y regístrala aquí: queda activa al instante con su código." className="mb-6">
      <form
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            const c = await api<Card>("/admin/gift-cards", { method: "POST", json: { ...f, amount: Number(f.amount.replace(/\D/g, "")) } });
            onDone(`Tarjeta ${c.code} creada${f.sendEmail ? " y enviada por correo" : ""}`);
          } catch (x) {
            setErr(errorMessage(x));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Monto"><input inputMode="numeric" required className="field" value={f.amount} onChange={set("amount")} /></Field>
        <Field label="Quien compra"><input required className="field" value={f.purchaserName} onChange={set("purchaserName")} /></Field>
        <Field label="Correo de quien compra"><input type="email" required className="field" value={f.purchaserEmail} onChange={set("purchaserEmail")} /></Field>
        <Field label="Quien recibe"><input required className="field" value={f.recipientName} onChange={set("recipientName")} /></Field>
        <Field label="Correo de quien recibe (opcional)"><input type="email" className="field" value={f.recipientEmail} onChange={set("recipientEmail")} /></Field>
        <Field label="Dedicatoria (opcional)"><input maxLength={300} className="field" value={f.message} onChange={set("message")} /></Field>
        <div className="sm:col-span-2 lg:col-span-3">
          <Toggle checked={f.sendEmail} onChange={(v) => setF({ ...f, sendEmail: v })} label="Enviar la tarjeta por correo" description="A quien recibe (o a quien compra si no hay correo), con el comprobante para quien compra." />
        </div>
        <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-3">
          <button type="submit" disabled={busy} className="btn-primary btn-sm">{busy ? "Creando…" : "Crear tarjeta activa"}</button>
          {err && <p role="alert" className="text-[13px] text-danger">{err}</p>}
        </div>
      </form>
    </Panel>
  );
}

function CardDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: (msg: string) => void }) {
  const { data, error, reload } = useAdminData<CardDetail>(`/admin/gift-cards/${id}`);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  async function run(path: string, json: unknown, msg: string) {
    setErr(null);
    try {
      await api(`/admin/gift-cards/${id}/${path}`, { method: "POST", json });
      onChanged(msg);
      reload();
      setAmount("");
      setNote("");
      setConfirmCancel(false);
    } catch (e) {
      setErr(errorMessage(e));
    }
  }
  const usable = data?.status === "ACTIVE" && !(data.expiresAt && new Date(data.expiresAt) <= new Date());
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-carbon/40" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label="Tarjeta de regalo" className="h-full w-full max-w-md overflow-y-auto bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-lg font-semibold tracking-wider">{data?.code ?? "…"}</p>
            {data && <Badge tone={STATUS[data.status].tone}>{STATUS[data.status].label}</Badge>}
          </div>
          <button onClick={onClose} aria-label="Cerrar"><CloseIcon /></button>
        </div>
        <ErrorBox message={error ?? err} />
        {!data ? !error && <Loading /> : (
          <>
            <div className="mt-6 rounded-card bg-inverse p-5 text-on-inverse">
              <p className="text-[12px] text-inverse-muted">Saldo disponible</p>
              <p className="h-display text-4xl">{formatCop(data.balance)}</p>
              <p className="text-[13px] text-inverse-muted">de {formatCop(data.initialAmount)} · vence {data.expiresAt ? formatDay(data.expiresAt, { day: "numeric", month: "long", year: "numeric" }) : "—"}</p>
            </div>
            <dl className="mt-5 grid grid-cols-[110px_1fr] gap-y-1.5 text-[13px]">
              <dt className="text-muted">Para</dt><dd>{data.recipientName}{data.recipientEmail ? ` · ${data.recipientEmail}` : ""}</dd>
              <dt className="text-muted">De</dt><dd>{data.purchaserName} · {data.purchaserEmail}</dd>
              <dt className="text-muted">Venta</dt><dd>{data.issuedByAdmin ? "En el restaurante" : data.paymentMethod ?? "—"}{data.paidAt ? ` · ${formatDay(data.paidAt)}` : ""}</dd>
              <dt className="text-muted">Envío</dt><dd>{data.deliveredAt ? `Enviada ${formatDay(data.deliveredAt)}` : data.sendAt ? `Programada ${formatDay(data.sendAt)}` : "—"}</dd>
              {data.message && <><dt className="text-muted">Dedicatoria</dt><dd className="italic">«{data.message}»</dd></>}
            </dl>

            {usable && (
              <form
                className="mt-6 space-y-3 rounded-card border border-line p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = Number(amount.replace(/\D/g, ""));
                  void run("redeem", { amount: n, note }, `Consumo de ${formatCop(n)} registrado`);
                }}
              >
                <p className="text-sm font-semibold">Registrar consumo</p>
                <div className="grid grid-cols-2 gap-2">
                  <input aria-label="Monto" inputMode="numeric" required placeholder="Monto" className="field" value={amount} onChange={(e) => setAmount(e.target.value)} />
                  <input aria-label="Nota" placeholder="Mesa, factura…" className="field" value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary btn-sm">Descontar</button>
                  <button type="button" onClick={() => setAmount(String(data.balance))} className="btn-ghost btn-sm">Todo el saldo</button>
                </div>
              </form>
            )}

            <h3 className="mt-6 text-sm font-semibold">Movimientos</h3>
            <ul className="mt-2 divide-y divide-line text-[13px]">
              {data.transactions.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                  <div><p>{t.note ?? "—"}</p><p className="text-[12px] text-muted">{formatDay(t.createdAt, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p></div>
                  <div className="text-right tabular-nums"><p className={cx("font-semibold", t.amount > 0 ? "text-ok" : "")}>{t.amount > 0 ? "+" : ""}{formatCop(t.amount)}</p><p className="text-[12px] text-muted">{formatCop(t.balance)}</p></div>
                </li>
              ))}
              {data.transactions.length === 0 && <li className="py-2 text-muted">Sin movimientos (pago pendiente).</li>}
            </ul>

            {data.status === "ACTIVE" && (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
                <button onClick={() => run("resend", {}, "Tarjeta reenviada por correo")} className="btn-outline btn-sm">Reenviar correo</button>
                {confirmCancel ? (
                  <>
                    <button onClick={() => run("cancel", {}, "Tarjeta anulada")} className="btn btn-sm bg-danger text-white">Sí, anular</button>
                    <button onClick={() => setConfirmCancel(false)} className="btn-ghost btn-sm">No</button>
                  </>
                ) : (
                  <button onClick={() => setConfirmCancel(true)} className="btn-ghost btn-sm text-danger">Anular</button>
                )}
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
