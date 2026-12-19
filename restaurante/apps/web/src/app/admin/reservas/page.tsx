"use client";

import { useEffect, useMemo, useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, useAdminData, useDebounced, useToast } from "@/components/admin/ui";
import { PhoneIcon, PlusIcon, WhatsAppIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { cx, formatDay } from "@/lib/format";
import { bogotaDate } from "@/lib/hours";

type Status = "PENDING" | "CONFIRMED" | "SEATED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
type WaitStatus = "WAITING" | "NOTIFIED" | "SEATED" | "CANCELLED";
type Area = { id: string; name: string; capacity: number; maxPartySize: number; active: boolean };
type Row = {
  id: string; code: string; time: string; startsAt: string; durationMin: number; partySize: number; name: string; email: string; phone: string;
  occasion: string | null; notes: string | null; status: Status; locale: string; areaId: string | null; area: string | null; hasAccount: boolean; isDemo: boolean; createdAt: string;
};
type Wait = { id: string; time: string; partySize: number; name: string; phone: string; email: string | null; notes: string | null; status: WaitStatus; area: string | null; createdAt: string; fitsNow: boolean };
type Day = {
  date: string;
  location: { id: string; name: string; slug: string };
  hours: { closed: boolean; shifts: { open: string; close: string }[]; note?: string | null };
  areas: Area[];
  totals: { reservations: number; covers: number; seated: number; noShows: number; cancelled: number; waiting: number };
  occupancy: { time: string; areas: { areaId: string; seated: number; capacity: number }[] }[];
  reservations: Row[];
  waitlist: Wait[];
};
type Month = { month: string; days: { date: string; reservations: number; covers: number }[] };
type LocationRow = { id: string; name: string; isMain: boolean; active: boolean };
type Hit = { id: string; code: string; date: string; time: string; partySize: number; name: string; phone: string; status: Status; locationId: string; location: string; area: string | null };

const STATUS: Record<Status, { label: string; tone: "neutral" | "ok" | "warn" | "danger" | "primary" }> = {
  PENDING: { label: "Por confirmar", tone: "warn" },
  CONFIRMED: { label: "Confirmada", tone: "primary" },
  SEATED: { label: "En mesa", tone: "ok" },
  COMPLETED: { label: "Completada", tone: "neutral" },
  CANCELLED: { label: "Cancelada", tone: "danger" },
  NO_SHOW: { label: "No llegó", tone: "danger" },
};
const NEXT: Partial<Record<Status, { to: Status; label: string }[]>> = {
  PENDING: [{ to: "CONFIRMED", label: "Confirmar" }, { to: "SEATED", label: "Sentar" }],
  CONFIRMED: [{ to: "SEATED", label: "Sentar" }, { to: "NO_SHOW", label: "No llegó" }],
  SEATED: [{ to: "COMPLETED", label: "Terminar" }],
  NO_SHOW: [{ to: "SEATED", label: "Llegó tarde" }],
  CANCELLED: [{ to: "CONFIRMED", label: "Reactivar" }],
  COMPLETED: [{ to: "SEATED", label: "Reabrir" }],
};
const OCCASION: Record<string, string> = { birthday: "Cumpleaños", anniversary: "Aniversario", business: "Negocios", date: "Cita", celebration: "Celebración", other: "Ocasión especial" };
const WAIT: Record<WaitStatus, string> = { WAITING: "Esperando", NOTIFIED: "Avisado", SEATED: "Sentado", CANCELLED: "Retirado" };

const addDays = (ymd: string, n: number) => new Date(new Date(`${ymd}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const waLink = (phone: string, text: string) => {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `57${digits}` : digits}?text=${encodeURIComponent(text)}`;
};

export default function AdminReservations() {
  const { data: locations, error: locError } = useAdminData<LocationRow[]>("/admin/locations");
  const [locationId, setLocationId] = useState<string | null>(null);
  const [date, setDate] = useState(bogotaDate());
  const [creating, setCreating] = useState<"reservation" | "waitlist" | null>(null);
  const [filter, setFilter] = useState<"active" | "all">("active");
  const toast = useToast();

  useEffect(() => {
    if (locations && !locationId) setLocationId((locations.find((l) => l.isMain) ?? locations[0])?.id ?? null);
  }, [locations, locationId]);

  const day = useAdminData<Day>(locationId ? `/admin/reservations/day?date=${date}&location=${locationId}` : null);
  const month = useAdminData<Month>(locationId ? `/admin/reservations/month?month=${date.slice(0, 7)}&location=${locationId}` : null);
  const reload = () => {
    day.reload();
    month.reload();
  };

  // El tablero del día se actualiza solo cada minuto (reservas nuevas desde el sitio).
  useEffect(() => {
    const t = setInterval(() => day.reload(), 60_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationId, date]);

  const d = day.data;
  const rows = useMemo(() => (d ? d.reservations.filter((r) => filter === "all" || !["CANCELLED"].includes(r.status)) : []), [d, filter]);

  return (
    <>
      <AdminTitle
        title="Reservas"
        subtitle="Agenda del día, capacidad por zona y franja, y lista de espera. Las reservas en línea llegan solas; las de teléfono o puerta se agregan aquí."
        actions={
          <>
            <button onClick={() => setCreating(creating === "waitlist" ? null : "waitlist")} className="btn-outline btn-sm">Lista de espera</button>
            <button onClick={() => setCreating(creating === "reservation" ? null : "reservation")} className="btn-primary btn-sm"><PlusIcon className="h-4 w-4" /> Nueva reserva</button>
          </>
        }
      />
      <ErrorBox message={locError ?? day.error ?? month.error} />

      <div className="mb-6 flex flex-wrap items-end gap-3">
        {locations && locations.length > 1 && (
          <Field label="Sede" className="w-56">
            <select className="field" value={locationId ?? ""} onChange={(e) => setLocationId(e.target.value)}>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}{l.active ? "" : " (inactiva)"}</option>)}
            </select>
          </Field>
        )}
        <div className="flex items-end gap-1">
          <button className="btn-outline btn-sm" aria-label="Día anterior" onClick={() => setDate(addDays(date, -1))}>‹</button>
          <Field label="Fecha" className="w-44">
            <input type="date" className="field h-10" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </Field>
          <button className="btn-outline btn-sm" aria-label="Día siguiente" onClick={() => setDate(addDays(date, 1))}>›</button>
          <button className="btn-ghost btn-sm" onClick={() => setDate(bogotaDate())}>Hoy</button>
        </div>
        <Search onPick={(h) => { setLocationId(h.locationId); setDate(h.date); }} />
      </div>

      {creating && d && (
        <NewEntry
          kind={creating}
          day={d}
          onClose={() => setCreating(null)}
          onSaved={(msg) => { toast.show(msg); setCreating(null); reload(); }}
        />
      )}

      {!d ? (
        <Loading />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <div className="min-w-0 space-y-6">
            <p className="text-sm text-muted">
              <span className="font-semibold text-fg first-letter:uppercase">{formatDay(d.date, { weekday: "long", day: "numeric", month: "long" })}</span>
              {" · "}
              {d.hours.closed ? `Cerrado${d.hours.note ? ` (${d.hours.note})` : ""}` : d.hours.shifts.map((s) => `${s.open}–${s.close}`).join(" y ")}
              {d.hours.note && !d.hours.closed ? ` · ${d.hours.note}` : ""}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <Kpi label="Reservas" value={d.totals.reservations} />
              <Kpi label="Personas" value={d.totals.covers} />
              <Kpi label="En mesa" value={d.totals.seated} />
              <Kpi label="En espera" value={d.totals.waiting} />
              <Kpi label="No llegaron" value={d.totals.noShows} />
              <Kpi label="Canceladas" value={d.totals.cancelled} />
            </div>

            <Panel
              title="Agenda"
              actions={
                <label className="flex items-center gap-2 text-[13px] text-muted">
                  <input type="checkbox" checked={filter === "all"} onChange={(e) => setFilter(e.target.checked ? "all" : "active")} className="accent-[var(--color-primary)]" /> Ver canceladas
                </label>
              }
            >
              {rows.length === 0 ? (
                <p className="text-sm text-muted">No hay reservas este día.</p>
              ) : (
                <ul className="-my-2 divide-y divide-line">
                  {rows.map((r) => <ReservationRow key={r.id} r={r} day={d} onChange={(msg) => { toast.show(msg); reload(); }} />)}
                </ul>
              )}
            </Panel>

            <Occupancy day={d} />
          </div>

          <div className="space-y-6">
            <MonthCalendar month={month.data} date={date} onPick={setDate} />
            <Waitlist day={d} onChange={(msg) => { toast.show(msg); reload(); }} />
          </div>
        </div>
      )}
      {toast.node}
    </>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="card px-4 py-3">
      <p className="text-[12px] text-muted">{label}</p>
      <p className="h-display text-2xl tabular-nums">{value}</p>
    </div>
  );
}

function Search({ onPick }: { onPick: (h: Hit) => void }) {
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim(), 300);
  const [hits, setHits] = useState<Hit[] | null>(null);
  useEffect(() => {
    if (dq.length < 2) {
      setHits(null);
      return;
    }
    let alive = true;
    api<Hit[]>(`/admin/reservations/search?q=${encodeURIComponent(dq)}`).then((h) => alive && setHits(h)).catch(() => alive && setHits([]));
    return () => {
      alive = false;
    };
  }, [dq]);
  return (
    <div className="relative ml-auto w-full sm:w-72">
      <Field label="Buscar">
        <input className="field h-10" placeholder="Nombre, código, celular o correo" value={q} onChange={(e) => setQ(e.target.value)} />
      </Field>
      {hits && (
        <ul className="absolute right-0 left-0 z-20 mt-1 max-h-80 overflow-y-auto rounded-card border border-line bg-surface shadow-lg">
          {hits.length === 0 && <li className="px-4 py-3 text-sm text-muted">Sin resultados</li>}
          {hits.map((h) => (
            <li key={h.id}>
              <button className="block w-full px-4 py-2.5 text-left text-sm hover:bg-surface-2" onClick={() => { onPick(h); setQ(""); }}>
                <span className="font-semibold">{h.name}</span> · {h.partySize} pers. <span className="text-muted">· {h.code}</span>
                <span className="block text-[12px] text-muted">{formatDay(h.date)} {h.time} · {h.location}{h.area ? ` · ${h.area}` : ""} · {STATUS[h.status].label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReservationRow({ r, day, onChange }: { r: Row; day: Day; onChange: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const patch = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    setErr(null);
    try {
      await api(`/admin/reservations/${r.id}`, { method: "PATCH", json: body });
      onChange(msg);
      setMoving(false);
      setConfirmCancel(false);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const past = new Date(r.startsAt).getTime() < Date.now();
  const late = r.status === "CONFIRMED" && Date.now() - new Date(r.startsAt).getTime() > 15 * 60_000 && Date.now() - new Date(r.startsAt).getTime() < 3 * 3_600_000;

  return (
    <li className={cx("py-3", r.status === "CANCELLED" && "opacity-60")}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="w-14 shrink-0">
          <p className="h-display text-xl tabular-nums">{r.time}</p>
          <p className="text-[11px] text-muted">{r.durationMin} min</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{r.name}</span>
            <span className="text-sm text-muted">{r.partySize} pers. · {r.area ?? "Sin zona"}</span>
            <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
            {late && <Badge tone="warn">Retrasada</Badge>}
            {r.occasion && <Badge tone="primary">{OCCASION[r.occasion] ?? r.occasion}</Badge>}
            {r.hasAccount && <Badge>Cliente con cuenta</Badge>}
            {r.locale === "en" && <Badge>EN</Badge>}
          </p>
          <p className="mt-0.5 text-[13px] text-muted">
            {r.code} · <a className="hover:underline" href={`tel:${r.phone}`}>{r.phone}</a>{r.email ? ` · ${r.email}` : ""}
          </p>
          {r.notes && <p className="mt-1 rounded-btn bg-surface-2 px-3 py-1.5 text-[13px]">{r.notes}</p>}
          {err && <p className="error-text">{err}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <a className="btn-ghost btn-sm px-2" href={`tel:${r.phone}`} aria-label={`Llamar a ${r.name}`}><PhoneIcon className="h-4 w-4" /></a>
          <a className="btn-ghost btn-sm px-2" href={waLink(r.phone, `Hola, ${r.name.split(" ")[0]}. Te escribimos de ${day.location.name} por tu reserva ${r.code}.`)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp a ${r.name}`}><WhatsAppIcon className="h-4 w-4" /></a>
          {(NEXT[r.status] ?? []).filter((a) => !(a.to === "NO_SHOW" && !past)).map((a) => (
            <button key={a.to} disabled={busy} className={cx("btn-sm", a.to === "SEATED" && ["PENDING", "CONFIRMED"].includes(r.status) ? "btn-primary" : "btn-outline")} onClick={() => patch({ status: a.to }, `${r.name}: ${STATUS[a.to].label.toLowerCase()}`)}>{a.label}</button>
          ))}
          {["PENDING", "CONFIRMED"].includes(r.status) && (
            <>
              <button disabled={busy} className="btn-ghost btn-sm" onClick={() => setMoving((v) => !v)}>Mover</button>
              <button disabled={busy} className="btn-ghost btn-sm text-danger" onClick={() => setConfirmCancel(true)}>Cancelar</button>
            </>
          )}
        </div>
      </div>
      {confirmCancel && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-btn border border-danger/30 bg-danger/5 px-3 py-2 text-sm">
          <span>¿Cancelar la reserva de {r.name}?</span>
          <button disabled={busy} className="btn-sm btn bg-danger text-white" onClick={() => patch({ status: "CANCELLED", notify: Boolean(r.email) }, "Reserva cancelada")}>
            {r.email ? "Cancelar y avisar por correo" : "Cancelar"}
          </button>
          {r.email && <button disabled={busy} className="btn-outline btn-sm" onClick={() => patch({ status: "CANCELLED" }, "Reserva cancelada")}>Cancelar sin correo</button>}
          <button className="btn-ghost btn-sm" onClick={() => setConfirmCancel(false)}>Volver</button>
        </div>
      )}
      {moving && <MoveForm r={r} day={day} busy={busy} onSubmit={(body) => patch(body, "Reserva actualizada")} />}
    </li>
  );
}

function MoveForm({ r, day, busy, onSubmit }: { r: Row; day: Day; busy: boolean; onSubmit: (b: Record<string, unknown>) => void }) {
  const [f, setF] = useState({ date: day.date, time: r.time, partySize: r.partySize, areaId: r.areaId ?? "", force: false, notify: Boolean(r.email) });
  return (
    <form
      className="mt-3 grid gap-3 rounded-btn border border-line bg-surface-2/50 p-3 sm:grid-cols-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ date: f.date, time: f.time, partySize: f.partySize, areaId: f.areaId || null, force: f.force, notify: f.notify });
      }}
    >
      <Field label="Fecha" className="sm:col-span-2"><input type="date" className="field h-10" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      <Field label="Hora"><input type="time" step={1800} className="field h-10" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
      <Field label="Personas"><input type="number" min={1} max={60} className="field h-10" value={f.partySize} onChange={(e) => setF({ ...f, partySize: Number(e.target.value) })} /></Field>
      <Field label="Zona" className="sm:col-span-2">
        <select className="field h-10" value={f.areaId} onChange={(e) => setF({ ...f, areaId: e.target.value })}>
          <option value="">La que tenga cupo</option>
          {day.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      <label className="flex items-center gap-2 text-[13px] sm:col-span-2"><input type="checkbox" checked={f.force} onChange={(e) => setF({ ...f, force: e.target.checked })} className="accent-[var(--color-primary)]" /> Aunque esté llena</label>
      {r.email && <label className="flex items-center gap-2 text-[13px] sm:col-span-2"><input type="checkbox" checked={f.notify} onChange={(e) => setF({ ...f, notify: e.target.checked })} className="accent-[var(--color-primary)]" /> Avisar al cliente</label>}
      <div className="sm:col-span-2 sm:text-right"><button disabled={busy} className="btn-primary btn-sm">Guardar</button></div>
    </form>
  );
}

function Occupancy({ day }: { day: Day }) {
  const [all, setAll] = useState(false);
  const areas = day.areas.filter((a) => a.active);
  if (day.hours.closed || day.occupancy.length === 0 || areas.length === 0) return null;
  const busy = day.occupancy.filter((o) => o.areas.some((a) => a.seated > 0));
  const rows = all || busy.length === 0 ? day.occupancy : busy;
  return (
    <Panel
      title="Ocupación por franja"
      description="Personas sentadas en cada zona frente a su capacidad. Una reserva ocupa su zona durante toda su duración."
      actions={
        <label className="flex shrink-0 items-center gap-2 text-[13px] text-muted">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="accent-[var(--color-primary)]" /> Todas las franjas
        </label>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-[13px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1.5 pr-3 font-semibold">Hora</th>
              {areas.map((a) => <th key={a.id} className="py-1.5 pr-3 font-semibold">{a.name} <span className="font-normal">({a.capacity})</span></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.time} className="border-t border-line">
                <td className="py-1.5 pr-3 tabular-nums">{o.time}</td>
                {areas.map((a) => {
                  const cell = o.areas.find((x) => x.areaId === a.id);
                  const pct = cell ? Math.min(100, Math.round((cell.seated / cell.capacity) * 100)) : 0;
                  return (
                    <td key={a.id} className="py-1.5 pr-3">
                      <div className="flex items-center gap-2" title={`${cell?.seated ?? 0} de ${a.capacity}`}>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <div className={cx("h-full rounded-full", pct >= 100 ? "bg-danger" : pct >= 75 ? "bg-oro" : "bg-ok")} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-12 text-right tabular-nums text-muted">{cell?.seated ?? 0}/{a.capacity}</span>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function MonthCalendar({ month, date, onPick }: { month: Month | null; date: string; onPick: (d: string) => void }) {
  const [y, m] = date.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0 = domingo
  const offset = (first + 6) % 7; // semana desde el lunes
  const today = bogotaDate();
  const max = Math.max(1, ...(month?.days.map((d) => d.covers) ?? [1]));
  return (
    <Panel title={formatDay(`${date.slice(0, 7)}-15`, { month: "long", year: "numeric" }).replace(/^./, (c) => c.toUpperCase())}>
      <div className="mb-2 flex justify-between">
        <button className="btn-ghost btn-sm" onClick={() => onPick(`${addDays(`${date.slice(0, 7)}-01`, -1).slice(0, 7)}-01`)}>‹ Mes anterior</button>
        <button className="btn-ghost btn-sm" onClick={() => onPick(addDays(`${date.slice(0, 7)}-28`, 5).slice(0, 7) + "-01")}>Mes siguiente ›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: offset }, (_, i) => <span key={`e${i}`} />)}
        {(month?.days ?? []).map((d) => {
          const on = d.date === date;
          const heat = d.covers / max;
          return (
            <button
              key={d.date}
              onClick={() => onPick(d.date)}
              title={`${d.reservations} reservas · ${d.covers} personas`}
              className={cx(
                "relative flex aspect-square flex-col items-center justify-center rounded-btn text-[13px] tabular-nums transition-colors",
                on ? "bg-primary text-on-primary" : "hover:bg-surface-2",
                d.date === today && !on && "ring-1 ring-primary",
              )}
            >
              {Number(d.date.slice(8))}
              {d.reservations > 0 && (
                <span className={cx("mt-0.5 h-1 rounded-full", on ? "bg-on-primary" : heat > 0.66 ? "bg-danger" : heat > 0.33 ? "bg-oro" : "bg-ok")} style={{ width: `${Math.max(20, heat * 70)}%` }} />
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[12px] text-muted">La barra de cada día crece con las personas reservadas.</p>
    </Panel>
  );
}

function Waitlist({ day, onChange }: { day: Day; onChange: (msg: string) => void }) {
  const [err, setErr] = useState<string | null>(null);
  const set = async (w: Wait, status: WaitStatus) => {
    setErr(null);
    try {
      const res = await api<{ emailed: boolean }>(`/admin/waitlist/${w.id}`, { method: "PATCH", json: { status } });
      onChange(status === "NOTIFIED" ? (res.emailed ? `Avisamos a ${w.name} por correo` : `${w.name} marcado como avisado`) : `${w.name}: ${WAIT[status].toLowerCase()}`);
    } catch (e) {
      setErr(errorMessage(e));
    }
  };
  const list = day.waitlist.filter((w) => w.status !== "CANCELLED");
  return (
    <Panel title="Lista de espera" description="Quien no encontró mesa. «Hay cupo» aparece cuando una cancelación libera lugar para ese grupo.">
      {err && <p className="error-text mb-2">{err}</p>}
      {list.length === 0 ? (
        <p className="text-sm text-muted">Nadie en espera este día.</p>
      ) : (
        <ul className="-my-2 divide-y divide-line">
          {list.map((w) => (
            <li key={w.id} className="py-3 text-sm">
              <p className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums font-semibold">{w.time}</span>
                <span className="font-semibold">{w.name}</span>
                <span className="text-muted">{w.partySize} pers.{w.area ? ` · ${w.area}` : ""}</span>
                {w.fitsNow && <Badge tone="ok">Hay cupo</Badge>}
                {w.status !== "WAITING" && <Badge>{WAIT[w.status]}</Badge>}
              </p>
              <p className="text-[12px] text-muted">{w.phone}{w.email ? ` · ${w.email}` : ""}</p>
              {w.notes && <p className="mt-1 text-[12px]">{w.notes}</p>}
              <div className="mt-2 flex flex-wrap gap-1.5">
                <a className="btn-outline btn-sm" href={waLink(w.phone, `Hola, ${w.name.split(" ")[0]}. Se liberó una mesa para ${w.partySize} cerca de las ${w.time} en ${day.location.name}. ¿Te la reservamos?`)} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon className="h-4 w-4" /> Escribir
                </a>
                {w.status === "WAITING" && <button className="btn-outline btn-sm" onClick={() => set(w, "NOTIFIED")}>{w.email ? "Avisar por correo" : "Marcar avisado"}</button>}
                {w.status !== "SEATED" && <button className="btn-primary btn-sm" onClick={() => set(w, "SEATED")}>Sentar</button>}
                <button className="btn-ghost btn-sm" onClick={() => set(w, "CANCELLED")}>Quitar</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function NewEntry({ kind, day, onClose, onSaved }: { kind: "reservation" | "waitlist"; day: Day; onClose: () => void; onSaved: (msg: string) => void }) {
  const [f, setF] = useState({ date: day.date, time: "20:00", partySize: 2, areaId: "", name: "", phone: "", email: "", occasion: "", notes: "", status: "CONFIRMED", locale: "es", force: false });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const isRes = kind === "reservation";
  return (
    <Panel title={isRes ? "Nueva reserva (teléfono o puerta)" : "Agregar a la lista de espera"} className="mb-6" actions={<button className="btn-ghost btn-sm" onClick={onClose}>Cerrar</button>}>
      <ErrorBox message={err} />
      <form
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            const base = { locationId: day.location.id, date: f.date, time: f.time, partySize: f.partySize, areaId: f.areaId || null, name: f.name, phone: f.phone, email: f.email || null, notes: f.notes || null };
            if (isRes) {
              const r = await api<{ code: string }>("/admin/reservations", { method: "POST", json: { ...base, occasion: f.occasion || null, status: f.status, locale: f.locale, force: f.force } });
              onSaved(`Reserva ${r.code} creada${f.email ? " · confirmación enviada" : ""}`);
            } else {
              await api("/admin/waitlist", { method: "POST", json: base });
              onSaved(`${f.name} agregado a la lista de espera`);
            }
          } catch (e2) {
            setErr(errorMessage(e2));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Fecha"><input type="date" required className="field" value={f.date} onChange={(e) => set("date", e.target.value)} /></Field>
        <Field label="Hora"><input type="time" required step={1800} className="field" value={f.time} onChange={(e) => set("time", e.target.value)} /></Field>
        <Field label="Personas"><input type="number" required min={1} max={60} className="field" value={f.partySize} onChange={(e) => set("partySize", Number(e.target.value))} /></Field>
        <Field label="Zona">
          <select className="field" value={f.areaId} onChange={(e) => set("areaId", e.target.value)}>
            <option value="">{isRes ? "La que tenga cupo" : "Cualquiera"}</option>
            {day.areas.filter((a) => a.active).map((a) => <option key={a.id} value={a.id}>{a.name} (hasta {a.maxPartySize})</option>)}
          </select>
        </Field>
        <Field label="Nombre"><input required minLength={2} className="field" value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Celular"><input required minLength={7} type="tel" className="field" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label="Correo (opcional)" hint={isRes ? "Si lo escribes, le llega la confirmación." : undefined}><input type="email" className="field" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
        {isRes && (
          <Field label="Ocasión">
            <select className="field" value={f.occasion} onChange={(e) => set("occasion", e.target.value)}>
              <option value="">Ninguna</option>
              {Object.entries(OCCASION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        )}
        <Field label="Notas" className="sm:col-span-2"><input className="field" maxLength={500} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        {isRes && (
          <>
            <Field label="Estado">
              <select className="field" value={f.status} onChange={(e) => set("status", e.target.value)}>
                <option value="CONFIRMED">Confirmada</option>
                <option value="PENDING">Por confirmar</option>
                <option value="SEATED">Ya está en la mesa</option>
              </select>
            </Field>
            <Field label="Idioma del correo">
              <select className="field" value={f.locale} onChange={(e) => set("locale", e.target.value)}>
                <option value="es">Español</option>
                <option value="en">Inglés</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={f.force} onChange={(e) => set("force", e.target.checked)} className="accent-[var(--color-primary)]" /> Reservar aunque la zona esté llena o fuera del horario</label>
          </>
        )}
        <div className="flex items-end justify-end sm:col-span-2 lg:col-span-4">
          <button disabled={busy} className="btn-primary">{busy ? "Guardando…" : isRes ? "Crear reserva" : "Agregar"}</button>
        </div>
      </form>
    </Panel>
  );
}
