"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, useAdminData, useDebounced, useToast } from "@/components/admin/ui";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop, formatDay } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders";
import { OrderDetail } from "./OrderDetail";
import { nextStep, ORDER_STATUS, paymentLabel, toCollect, type AdminOrder, type Board } from "./shared";

type LocationRow = { id: string; name: string; isMain: boolean; active: boolean };
const SOUND_KEY = "restaurante_panel_sonido";
const POLL_MS = 8000;
/** Un pedido programado pasa a la cocina cuando falta esto para su hora. */
const SOON_MS = 75 * 60_000;

const hhmm = (iso: string) => formatDay(iso, { hour: "2-digit", minute: "2-digit", hour12: false });
const isLater = (o: AdminOrder, now: number) => o.status === "RECEIVED" && Boolean(o.scheduledFor) && new Date(o.scheduledFor!).getTime() - now > SOON_MS;

export default function AdminOrders() {
  const [tab, setTab] = useState<"board" | "history">("board");
  const { data: locations } = useAdminData<LocationRow[]>("/admin/locations");
  const [location, setLocation] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const toast = useToast();

  // El correo de aviso enlaza al pedido con ?pedido=<id>.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("pedido");
    if (id) setOpen(id);
  }, []);

  const changed = (msg: string) => {
    toast.show(msg);
    setVersion((v) => v + 1);
  };

  return (
    <>
      <AdminTitle title="Pedidos" subtitle="Los pedidos entran solos cuando se pagan o si son contra entrega. El tablero se actualiza cada pocos segundos." />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="flex gap-1 rounded-btn bg-surface-2 p-1" role="group" aria-label="Vista">
          {(["board", "history"] as const).map((x) => (
            <button key={x} type="button" aria-pressed={tab === x} onClick={() => setTab(x)} className={cx("h-10 rounded-btn px-4 text-sm font-semibold", tab === x ? "bg-surface shadow-sm" : "text-muted")}>{x === "board" ? "Tablero" : "Historial"}</button>
          ))}
        </div>
        {locations && locations.length > 1 && (
          <Field label="Sede" className="w-56">
            <select className="field" value={location} onChange={(e) => setLocation(e.target.value)}>
              <option value="">Todas</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </Field>
        )}
      </div>
      {tab === "board" ? <BoardView location={location} version={version} onOpen={setOpen} onChange={changed} /> : <History location={location} version={version} onOpen={setOpen} />}
      {open && <OrderDetail key={open} id={open} onClose={() => setOpen(null)} onChange={changed} />}
      {toast.node}
    </>
  );
}

/** Dos tonos cortos: se oyen en la cocina sin archivos de audio. */
function useChime() {
  const ctx = useRef<AudioContext | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const saved = window.localStorage.getItem(SOUND_KEY) === "1";
    setOn(saved);
    if (!saved) return;
    // El navegador solo permite sonar después de un toque en la página.
    const unlock = () => (ctx.current ??= new AudioContext());
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);
  useEffect(() => () => void ctx.current?.close(), []);
  const play = useCallback(() => {
    const c = ctx.current;
    if (!c) return;
    [660, 880].forEach((f, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      const at = c.currentTime + i * 0.22;
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.25, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.4);
      osc.connect(gain).connect(c.destination);
      osc.start(at);
      osc.stop(at + 0.4);
    });
  }, []);
  const toggle = () => {
    const next = !on;
    setOn(next);
    window.localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    if (next) {
      ctx.current ??= new AudioContext();
      void ctx.current.resume().then(play);
    }
  };
  return { on, toggle, play };
}

function BoardView({ location, version, onOpen, onChange }: { location: string; version: number; onOpen: (id: string) => void; onChange: (msg: string) => void }) {
  const { data, error, reload } = useAdminData<Board>(`/admin/orders/board${location ? `?location=${location}` : ""}`);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { on, toggle, play } = useChime();
  const seen = useRef<Set<string> | null>(null);
  const refresh = useRef(reload);
  refresh.current = reload;

  useEffect(() => {
    const id = setInterval(() => refresh.current(), POLL_MS);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (version) refresh.current();
  }, [version]);
  // Al cambiar de sede, los pedidos que ya estaban no son nuevos.
  useEffect(() => {
    seen.current = null;
  }, [location]);
  useEffect(() => {
    if (!data) return;
    const ids = data.active.map((o) => o.id);
    if (seen.current && on && ids.some((id) => !seen.current!.has(id))) play();
    seen.current = new Set([...(seen.current ?? []), ...ids]);
  }, [data, on, play]);
  // El título de la pestaña avisa aunque el panel esté en segundo plano.
  const fresh = data?.active.filter((o) => o.status === "RECEIVED").length ?? 0;
  useEffect(() => {
    const before = document.title;
    if (fresh) document.title = `(${fresh}) Pedidos`;
    return () => {
      document.title = before;
    };
  }, [fresh]);

  if (!data) return error ? <ErrorBox message={error} /> : <Loading />;
  const now = new Date(data.now).getTime();
  const move = async (o: AdminOrder, status: OrderStatus) => {
    setBusy(o.id);
    setErr(null);
    try {
      await api(`/admin/orders/${o.id}/status`, { method: "PATCH", json: { status } });
      onChange(`${o.number}: ${ORDER_STATUS[status].label.toLowerCase()}`);
    } catch (e) {
      setErr(errorMessage(e));
      reload();
    } finally {
      setBusy(null);
    }
  };
  const later = data.active.filter((o) => isLater(o, now));
  const columns = [
    { title: "Recibidos", rows: data.active.filter((o) => o.status === "RECEIVED" && !isLater(o, now)) },
    { title: "En preparación", rows: data.active.filter((o) => o.status === "PREPARING") },
    { title: "Listos", rows: data.active.filter((o) => o.status === "READY") },
    { title: "En camino", rows: data.active.filter((o) => o.status === "OUT_FOR_DELIVERY") },
  ];

  return (
    <div className="space-y-6">
      <ErrorBox message={err ?? (error && `Sin conexión: el tablero puede estar desactualizado. ${error}`)} />
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
        <button type="button" aria-pressed={on} onClick={toggle} className="btn-outline btn-sm">{on ? "Sonido activado" : "Activar sonido"}</button>
        <span>Actualizado {hhmm(data.now)}</span>
        {data.pendingPayment > 0 && <span>{data.pendingPayment} esperando pago</span>}
      </div>

      {data.attention.length > 0 && (
        <Panel title="Pagos por resolver" description="Se pagaron, pero el pedido ya estaba cancelado. Prepáralos o devuelve el dinero." className="border-danger/40">
          <ul className="divide-y divide-line text-sm">
            {data.attention.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span><span className="font-semibold">{o.number}</span> · {o.name} · {formatCop(o.total - o.giftCardAmount)}</span>
                <span className="flex gap-2">
                  <button disabled={busy === o.id} className="btn-primary btn-sm" onClick={() => void move(o, "RECEIVED")}>Reactivar</button>
                  <button className="btn-outline btn-sm" onClick={() => onOpen(o.id)}>Ver y reembolsar</button>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {columns.map((c) => (
          <section key={c.title} aria-label={c.title} className="rounded-card bg-surface-2/60 p-3">
            <h2 className="flex justify-between px-1 pb-3 text-[15px] font-semibold">{c.title} <span className="text-muted tabular-nums">{c.rows.length}</span></h2>
            {c.rows.length === 0 && <p className="px-1 pb-2 text-[13px] text-muted">Ninguno por ahora</p>}
            <ul className="space-y-3">
              {c.rows.map((o) => <li key={o.id}><OrderCard o={o} now={now} busy={busy === o.id} showLocation={!location} onOpen={() => onOpen(o.id)} onMove={(s) => void move(o, s)} /></li>)}
            </ul>
          </section>
        ))}
      </div>

      {later.length > 0 && (
        <Panel title="Programados para más tarde" description="Pasan a «Recibidos» cuando falta poco más de una hora.">
          <OrderRows rows={later} onOpen={onOpen} when={(o) => formatDay(o.scheduledFor!, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })} />
        </Panel>
      )}
      {data.done.length > 0 && (
        <Panel title="Entregados hoy"><OrderRows rows={data.done} onOpen={onOpen} when={(o) => hhmm(o.createdAt)} /></Panel>
      )}
    </div>
  );
}

function OrderCard({ o, now, busy, showLocation, onOpen, onMove }: { o: AdminOrder; now: number; busy: boolean; showLocation: boolean; onOpen: () => void; onMove: (s: OrderStatus) => void }) {
  const next = nextStep(o);
  const left = o.estimatedAt ? Math.round((new Date(o.estimatedAt).getTime() - now) / 60_000) : null;
  const collect = toCollect(o);
  return (
    <article className="card p-4 text-sm">
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <span className="flex items-start justify-between gap-2">
          <span className="font-semibold">{o.number}</span>
          {left !== null && <Badge tone={left < 0 ? "danger" : left <= 10 ? "warn" : "neutral"}>{left < 0 ? `${-left} min tarde` : `${left} min`}</Badge>}
        </span>
        <span className="mt-0.5 block text-[13px] text-muted">
          {o.type === "DELIVERY" ? `Domicilio · ${o.neighborhood ?? ""}` : "Para recoger"}{o.scheduledFor ? ` · programado ${hhmm(o.scheduledFor)}` : ""}{showLocation ? ` · ${o.location.name}` : ""}
        </span>
        <span className="mt-1 block font-medium">{o.name}</span>
      </button>
      <ul className="mt-3 space-y-1.5 border-t border-line pt-3">
        {o.items.map((i) => (
          <li key={i.id}>
            <span className="font-semibold tabular-nums">{i.quantity} ×</span> {i.name}
            {i.modifiers.length > 0 && <span className="block pl-5 text-[13px] text-muted">{i.modifiers.map((m) => m.option).join(" · ")}</span>}
            {i.notes && <span className="block pl-5 text-[13px] font-medium text-primary">{i.notes}</span>}
          </li>
        ))}
      </ul>
      {o.notes && <p className="mt-3 rounded-card bg-oro/15 px-3 py-2 text-[13px]">{o.notes}</p>}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
        <span className="text-[13px]">{collect ? <span className="font-semibold">Cobrar <span className="whitespace-nowrap">{formatCop(collect)}</span></span> : <span className="text-ok">Pagado</span>}</span>
        {next && <button type="button" disabled={busy} onClick={() => onMove(next.to)} className="btn-primary btn-sm">{next.label}</button>}
      </div>
    </article>
  );
}

function OrderRows({ rows, onOpen, when }: { rows: AdminOrder[]; onOpen: (id: string) => void; when: (o: AdminOrder) => string }) {
  return (
    <ul className="divide-y divide-line text-sm">
      {rows.map((o) => (
        <li key={o.id}>
          <button type="button" onClick={() => onOpen(o.id)} className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-left hover:text-primary">
            <span><span className="font-semibold">{o.number}</span> · {o.name} <span className="text-muted">· {o.type === "DELIVERY" ? "domicilio" : "recoger"} · {o.location.name}</span></span>
            <span className="text-muted tabular-nums">{when(o)} · {formatCop(o.total)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function History({ location, version, onOpen }: { location: string; version: number; onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(1);
  const search = useDebounced(q);
  useEffect(() => setPage(1), [search, status, type, date, location]);
  const params = new URLSearchParams(Object.entries({ q: search.trim(), status, type, date, location, page: String(page) }).filter(([, v]) => v));
  const { data, error, reload } = useAdminData<{ items: AdminOrder[]; total: number; page: number; pages: number }>(`/admin/orders?${params}`);
  const refresh = useRef(reload);
  refresh.current = reload;
  useEffect(() => {
    if (version) refresh.current();
  }, [version]);

  return (
    <div className="space-y-4">
      <ErrorBox message={error} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Buscar"><input type="search" className="field" placeholder="Número, nombre, correo o celular" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Estado"><select className="field" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todos</option>{Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
        <Field label="Tipo"><select className="field" value={type} onChange={(e) => setType(e.target.value)}><option value="">Todos</option><option value="DELIVERY">Domicilio</option><option value="PICKUP">Para recoger</option></select></Field>
        <Field label="Día"><input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      {!data ? !error && <Loading /> : data.items.length === 0 ? (
        <p className="card p-8 text-center text-sm text-muted">No hay pedidos con esos filtros.</p>
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="border-b border-line text-left text-[13px] text-muted">{["Pedido", "Cliente", "Tipo", "Pago", "Estado", "Total"].map((h) => <th key={h} className="px-4 py-3 font-medium last:text-right">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {data.items.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3"><button type="button" className="font-semibold text-primary hover:underline" onClick={() => onOpen(o.id)}>{o.number}</button><span className="block text-[12px] text-muted">{formatDay(o.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })}</span></td>
                    <td className="px-4 py-3">{o.name}<span className="block text-[12px] text-muted">{o.phone}</span></td>
                    <td className="px-4 py-3">{o.type === "DELIVERY" ? "Domicilio" : "Recoger"}<span className="block text-[12px] text-muted">{o.location.name}</span></td>
                    <td className="px-4 py-3">{paymentLabel(o)}</td>
                    <td className="px-4 py-3"><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCop(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-sm text-muted">
            <span>{data.total} {data.total === 1 ? "pedido" : "pedidos"}</span>
            {data.pages > 1 && (
              <span className="flex items-center gap-2">
                <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
                {data.page} de {data.pages}
                <button className="btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Siguiente</button>
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
