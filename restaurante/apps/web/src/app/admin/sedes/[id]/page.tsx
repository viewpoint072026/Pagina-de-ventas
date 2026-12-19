"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminTitle, Badge, DAYS, ErrorBox, Field, Loading, Panel, Toggle, useAdminData, useToast } from "@/components/admin/ui";
import { PlusIcon, TrashIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop, formatDay } from "@/lib/format";
import type { Shift, WeeklyHours } from "@/lib/hours";

type SpecialDay = { id: string; date: string; closed: boolean; open: string | null; close: string | null; note: string | null; noteEn: string | null };
type Location = {
  id: string; slug: string; name: string; address: string; neighborhood: string | null; city: string; department: string;
  latitude: number | null; longitude: number | null; phone: string | null; whatsapp: string | null; email: string | null;
  directions: string | null; directionsEn: string | null; parking: string | null; parkingEn: string | null;
  isMain: boolean; active: boolean; sortOrder: number; hours: WeeklyHours; specialDays: SpecialDay[];
  areas: { id: string; name: string; capacity: number; maxPartySize: number; active: boolean }[];
  deliveryZones: { id: string; name: string; neighborhoods: string[]; fee: number; minOrder: number; freeFrom: number | null; etaMinutes: number; active: boolean }[];
};

const INFO = ["name", "slug", "address", "neighborhood", "city", "department", "latitude", "longitude", "phone", "whatsapp", "email", "directions", "directionsEn", "parking", "parkingEn", "isMain", "active", "sortOrder"] as const;
type Info = Pick<Location, (typeof INFO)[number]>;
const WEEK = [1, 2, 3, 4, 5, 6, 0];

export default function AdminLocation() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, setData } = useAdminData<Location>(`/admin/locations/${id}`);
  const toast = useToast();
  const [info, setInfo] = useState<Info | null>(null);
  const [hours, setHours] = useState<WeeklyHours | null>(null);
  const [err, setErr] = useState<{ info?: string; hours?: string; special?: string; delete?: string }>({});
  const [saving, setSaving] = useState<"info" | "hours" | null>(null);

  useEffect(() => {
    if (!data) return;
    setInfo(Object.fromEntries(INFO.map((k) => [k, data[k] ?? ""])) as unknown as Info);
    setHours(data.hours.map((d) => d.map((s) => ({ ...s }))) as WeeklyHours);
  }, [data]);

  if (!data || !info || !hours) return (<><AdminTitle title="Sede" /><ErrorBox message={error} />{!error && <Loading />}</>);

  const set = <K extends keyof Info>(k: K, v: Info[K]) => setInfo((f) => (f ? { ...f, [k]: v } : f));
  const text = (k: keyof Info) => ({ value: String(info[k] ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value as never) });
  const setDay = (d: number, shifts: Shift[]) => setHours((h) => (h ? (h.map((x, i) => (i === d ? shifts : x)) as WeeklyHours) : h));

  return (
    <>
      <AdminTitle
        title={data.name}
        subtitle={<><Link href="/admin/sedes" className="text-primary hover:underline">Sedes</Link> · {data.city}{data.isMain ? " · sede principal" : ""}</>}
      />

      <div className="space-y-6">
        <Panel title="Datos de la sede">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving("info");
              setErr({});
              try {
                const latitude = info.latitude === null || String(info.latitude) === "" ? null : Number(info.latitude);
                const longitude = info.longitude === null || String(info.longitude) === "" ? null : Number(info.longitude);
                setData(await api<Location>(`/admin/locations/${id}`, { method: "PATCH", json: { ...info, latitude, longitude, sortOrder: Number(info.sortOrder) || 0 } }));
                toast.show("Datos de la sede guardados.");
              } catch (e2) {
                setErr({ info: errorMessage(e2) });
              } finally {
                setSaving(null);
              }
            }}
          >
            <ErrorBox message={err.info ?? null} />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Nombre"><input required className="field" {...text("name")} /></Field>
              <Field label="Identificador (URL)" hint="Minúsculas y guiones, p. ej. chapinero."><input required className="field" {...text("slug")} /></Field>
              <Field label="Dirección"><input required className="field" {...text("address")} /></Field>
              <Field label="Barrio"><input className="field" {...text("neighborhood")} /></Field>
              <Field label="Ciudad"><input required className="field" {...text("city")} /></Field>
              <Field label="Departamento"><input required className="field" {...text("department")} /></Field>
              <Field label="Latitud" hint="Para el mapa: clic derecho en OpenStreetMap o Google Maps → coordenadas."><input className="field" inputMode="decimal" {...text("latitude")} /></Field>
              <Field label="Longitud"><input className="field" inputMode="decimal" {...text("longitude")} /></Field>
              <Field label="Orden en el sitio"><input type="number" min={0} className="field" {...text("sortOrder")} /></Field>
              <Field label="Teléfono de la sede" hint="Vacío = el del restaurante."><input className="field" {...text("phone")} /></Field>
              <Field label="WhatsApp de la sede" hint="57 + celular, o vacío."><input className="field" inputMode="numeric" {...text("whatsapp")} /></Field>
              <Field label="Correo de la sede"><input type="email" className="field" {...text("email")} /></Field>
              <Field label="Cómo llegar (español)"><textarea className="field-area" {...text("directions")} /></Field>
              <Field label="Cómo llegar (inglés)"><textarea className="field-area" {...text("directionsEn")} /></Field>
              <div className="grid gap-5">
                <Field label="Parqueadero (español)"><input className="field" {...text("parking")} /></Field>
                <Field label="Parqueadero (inglés)"><input className="field" {...text("parkingEn")} /></Field>
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Toggle label="Sede principal" description={data.isMain ? "Para cambiarla, marca otra sede como principal." : "Se muestra en el encabezado y el pie del sitio."} checked={info.isMain} onChange={(v) => set("isMain", v)} />
              <Toggle label="Activa" description="Las sedes inactivas no aparecen en el sitio." checked={info.active} onChange={(v) => set("active", v)} />
            </div>
            <div className="mt-5 flex justify-end">
              <button type="submit" disabled={saving === "info"} className="btn-primary btn-sm disabled:opacity-60">{saving === "info" ? "Guardando…" : "Guardar datos"}</button>
            </div>
          </form>
        </Panel>

        <Panel title="Horario semanal" description="Agrega varios turnos si cierras entre almuerzo y cena. Un cierre menor que la apertura (p. ej. 18:00 – 01:00) termina después de medianoche.">
          <ErrorBox message={err.hours ?? null} />
          <div className="divide-y divide-line">
            {WEEK.map((d) => (
              <div key={d} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                <p className="w-28 shrink-0 font-medium">{DAYS[d]}</p>
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  {hours[d].length === 0 && <span className="text-sm text-muted">Cerrado</span>}
                  {hours[d].map((s, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5 rounded-btn border border-line bg-surface px-2 py-1">
                      <input type="time" aria-label={`${DAYS[d]}, turno ${i + 1}, abre`} value={s.open} onChange={(e) => setDay(d, hours[d].map((x, j) => (j === i ? { ...x, open: e.target.value } : x)))} className="bg-transparent text-sm tabular-nums" />
                      <span aria-hidden="true">–</span>
                      <input type="time" aria-label={`${DAYS[d]}, turno ${i + 1}, cierra`} value={s.close} onChange={(e) => setDay(d, hours[d].map((x, j) => (j === i ? { ...x, close: e.target.value } : x)))} className="bg-transparent text-sm tabular-nums" />
                      <button type="button" onClick={() => setDay(d, hours[d].filter((_, j) => j !== i))} className="ml-1 text-muted hover:text-danger" aria-label={`Quitar turno ${i + 1} del ${DAYS[d]}`}><TrashIcon className="h-4 w-4" /></button>
                    </span>
                  ))}
                  <button type="button" onClick={() => setDay(d, [...hours[d], hours[d].length ? { open: "18:00", close: "22:00" } : { open: "07:00", close: "22:00" }])} className="btn-ghost btn-sm h-8 px-2.5">
                    <PlusIcon className="h-4 w-4" /> Turno
                  </button>
                </div>
                {d === 1 && (
                  <button type="button" onClick={() => setHours((h) => (h ? (h.map((x, i) => (i >= 2 && i <= 5 ? h[1].map((s) => ({ ...s })) : x)) as WeeklyHours) : h))} className="text-[13px] text-primary hover:underline">
                    Copiar a martes–viernes
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={saving === "hours"}
              className="btn-primary btn-sm disabled:opacity-60"
              onClick={async () => {
                setSaving("hours");
                setErr({});
                try {
                  const shifts = hours.flatMap((day, dayOfWeek) => day.map((s) => ({ dayOfWeek, ...s })));
                  setData(await api<Location>(`/admin/locations/${id}/hours`, { method: "PUT", json: { shifts } }));
                  toast.show("Horario guardado.");
                } catch (e2) {
                  setErr({ hours: errorMessage(e2) });
                } finally {
                  setSaving(null);
                }
              }}
            >
              {saving === "hours" ? "Guardando…" : "Guardar horario"}
            </button>
          </div>
        </Panel>

        <SpecialDays location={data} onChange={(specialDays) => setData({ ...data, specialDays })} />

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Zonas del salón" description="Capacidad por franja para las reservas. Se editan en la tarea 4 (reservas).">
            {data.areas.length === 0 ? <p className="text-sm text-muted">Sin zonas.</p> : (
              <ul className="divide-y divide-line text-sm">
                {data.areas.map((a) => (
                  <li key={a.id} className="flex justify-between py-2"><span>{a.name}</span><span className="text-muted">{a.capacity} personas · grupos hasta {a.maxPartySize}</span></li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Zonas de domicilio" description="Costo, pedido mínimo y tiempo. Se editan en la tarea 5 (pedidos).">
            {data.deliveryZones.length === 0 ? <p className="text-sm text-muted">Sin zonas de domicilio.</p> : (
              <ul className="divide-y divide-line text-sm">
                {data.deliveryZones.map((z) => (
                  <li key={z.id} className="py-2">
                    <div className="flex justify-between gap-3"><span className="font-medium">{z.name}</span><span className="tabular-nums">{formatCop(z.fee)}</span></div>
                    <p className="text-[12px] text-muted">Mínimo {formatCop(z.minOrder)}{z.freeFrom ? ` · gratis desde ${formatCop(z.freeFrom)}` : ""} · {z.etaMinutes} min · {z.neighborhoods.join(", ")}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        {!data.isMain && (
          <Panel title="Borrar sede">
            <ErrorBox message={err.delete ?? null} />
            <p className="mb-3 text-sm text-muted">Solo se puede borrar una sede sin reservas ni pedidos. Si tiene historial, desactívala.</p>
            <button
              type="button"
              className="btn-outline btn-sm border-danger text-danger hover:bg-danger hover:text-white"
              onClick={async () => {
                setErr({});
                try {
                  await api(`/admin/locations/${id}`, { method: "DELETE" });
                  router.replace("/admin/sedes");
                } catch (e2) {
                  setErr({ delete: errorMessage(e2) });
                }
              }}
            >
              <TrashIcon className="h-4 w-4" /> Borrar {data.name}
            </button>
          </Panel>
        )}
      </div>
      {toast.node}
    </>
  );
}

function SpecialDays({ location, onChange }: { location: Location; onChange: (d: SpecialDay[]) => void }) {
  const [date, setDate] = useState("");
  const [closed, setClosed] = useState(true);
  const [open, setOpen] = useState("10:00");
  const [close, setClose] = useState("16:00");
  const [note, setNote] = useState("");
  const [noteEn, setNoteEn] = useState("");
  const [error, setError] = useState<string | null>(null);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());

  return (
    <Panel title="Festivos y cierres" description="Una fecha especial reemplaza el horario semanal ese día. El sitio la usa para «Abierto ahora».">
      <form
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          try {
            const d = await api<SpecialDay>(`/admin/locations/${location.id}/special-days`, { method: "POST", json: { date, closed, open: closed ? undefined : open, close: closed ? undefined : close, note, noteEn } });
            onChange([...location.specialDays.filter((x) => x.date !== d.date), d].sort((a, b) => a.date.localeCompare(b.date)));
            setDate("");
            setNote("");
            setNoteEn("");
          } catch (e2) {
            setError(errorMessage(e2));
          }
        }}
      >
        <Field label="Fecha"><input type="date" required min={today} className="field" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <div>
          <span className="label">Ese día</span>
          <div className="flex h-12 items-center gap-1 rounded-btn border border-line bg-surface p-1" role="radiogroup" aria-label="Ese día">
            {[true, false].map((v) => (
              <button key={String(v)} type="button" role="radio" aria-checked={closed === v} onClick={() => setClosed(v)} className={cx("h-full flex-1 rounded-btn text-[13px] font-semibold", closed === v ? "bg-fg text-bg" : "text-muted")}>
                {v ? "Cerrado" : "Horario especial"}
              </button>
            ))}
          </div>
        </div>
        {!closed && (
          <div className="flex gap-2">
            <Field label="Abre" className="flex-1"><input type="time" required className="field" value={open} onChange={(e) => setOpen(e.target.value)} /></Field>
            <Field label="Cierra" className="flex-1"><input type="time" required className="field" value={close} onChange={(e) => setClose(e.target.value)} /></Field>
          </div>
        )}
        <Field label="Motivo (español)"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Navidad" /></Field>
        <Field label="Motivo (inglés)"><input className="field" value={noteEn} onChange={(e) => setNoteEn(e.target.value)} placeholder="Christmas Day" /></Field>
        <button type="submit" className="btn-primary btn-sm h-12">Agregar fecha</button>
      </form>
      {error && <p role="alert" className="error-text">{error}</p>}
      {location.specialDays.length === 0 ? (
        <p className="mt-5 text-sm text-muted">No hay fechas especiales.</p>
      ) : (
        <ul className="mt-5 divide-y divide-line border-t border-line">
          {location.specialDays.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="w-36 font-medium capitalize">{formatDay(d.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
              {d.closed ? <Badge tone="danger">Cerrado</Badge> : <Badge tone="warn">{d.open} – {d.close}</Badge>}
              <span className="flex-1 truncate text-muted">{d.note}{d.noteEn ? ` · ${d.noteEn}` : ""}</span>
              {d.date < today && <span className="text-[12px] text-muted">Pasada</span>}
              <button
                type="button"
                aria-label={`Quitar ${d.date}`}
                className="text-muted hover:text-danger"
                onClick={async () => {
                  try {
                    await api(`/admin/special-days/${d.id}`, { method: "DELETE" });
                    onChange(location.specialDays.filter((x) => x.id !== d.id));
                  } catch (e2) {
                    setError(errorMessage(e2));
                  }
                }}
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
