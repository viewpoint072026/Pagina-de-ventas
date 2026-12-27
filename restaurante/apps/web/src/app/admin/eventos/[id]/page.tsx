"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, useAdminData, useToast } from "@/components/admin/ui";
import { ExternalIcon, TrashIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop } from "@/lib/format";
import { slugify } from "../../sedes/shared";
import { fmtDateTime, joinBogota, splitBogota, STATUS_LABEL, type AdminEvent } from "../shared";

type Registration = {
  id: string; code: string; name: string; email: string; phone: string; seats: number; total: number;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED"; paymentMethod: "WOMPI" | "MERCADOPAGO" | "PAYU" | "COD" | null;
  paidAt: string | null; createdAt: string; holdActive: boolean; locale: string;
};
type Detail = AdminEvent & { registrations: Registration[]; paymentMethods: { method: string; label: string; configured: boolean }[] };
type LocationOpt = { id: string; name: string; active: boolean };

const METHOD = { WOMPI: "Wompi", MERCADOPAGO: "Mercado Pago", PAYU: "PayU", COD: "En el restaurante" } as const;
const EMPTY = { title: "", titleEn: "", slug: "", summary: "", summaryEn: "", description: "", descriptionEn: "", image: "", locationId: "", date: "", start: "19:00", end: "22:00", price: "0", capacity: "", status: "DRAFT" as AdminEvent["status"] };
type Form = typeof EMPTY;

/** CSV de inscritos para imprimir en la entrada (con protección contra fórmulas en Excel). */
function downloadCsv(e: Detail) {
  const cell = (v: string | number) => {
    const s = String(v);
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const rows = e.registrations.filter((r) => r.status !== "CANCELLED");
  const lines = [
    ["Código", "Nombre", "Correo", "Teléfono", "Cupos", "Total", "Estado", "Pago", "Pagado"].join(","),
    ...rows.map((r) => [r.code, r.name, r.email, r.phone, r.seats, r.total, r.status === "CONFIRMED" ? "Confirmada" : "Pagando", r.paymentMethod ? METHOD[r.paymentMethod] : "Gratis", r.paidAt ? "Sí" : r.total ? "No" : "-"].map(cell).join(",")),
  ];
  const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `inscritos-${e.slug}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminEventDetail() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "nuevo";
  const router = useRouter();
  const { data, error, reload } = useAdminData<Detail>(isNew ? null : `/admin/events/${id}`);
  const { data: locations } = useAdminData<LocationOpt[]>("/admin/locations");
  const toast = useToast();
  const [form, setForm] = useState<Form | null>(isNew ? EMPTY : null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [filter, setFilter] = useState<"active" | "all">("active");
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!data) return;
    const s = splitBogota(data.startsAt);
    setForm({
      title: data.title, titleEn: data.titleEn ?? "", slug: data.slug, summary: data.summary, summaryEn: data.summaryEn ?? "", description: data.description, descriptionEn: data.descriptionEn ?? "",
      image: data.image ?? "", locationId: data.locationId ?? "", date: s.date, start: s.time, end: splitBogota(data.endsAt).time, price: String(data.price), capacity: data.capacity == null ? "" : String(data.capacity), status: data.status,
    });
  }, [data]);

  if (!isNew && !data) return error ? <ErrorBox message={error} /> : <Loading />;
  if (!form) return <Loading />;
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const v = e.target.value;
    setForm((f) => ({ ...f!, [k]: v, ...(k === "title" && !slugTouched ? { slug: slugify(v) } : {}) }));
  };

  async function save(status?: AdminEvent["status"]) {
    setErr(null);
    setSaving(true);
    try {
      const f = form!;
      if (!f.date) throw new Error("Elige la fecha del evento");
      const startsAt = joinBogota(f.date, f.start);
      const body = {
        title: f.title, titleEn: f.titleEn, slug: f.slug, summary: f.summary, summaryEn: f.summaryEn, description: f.description, descriptionEn: f.descriptionEn,
        image: f.image, locationId: f.locationId, startsAt, endsAt: joinBogota(f.date, f.end, startsAt),
        price: Number(f.price.replace(/\D/g, "") || 0), capacity: f.capacity ? Number(f.capacity) : null, status: status ?? f.status,
      };
      if (isNew) {
        const created = await api<{ id: string }>("/admin/events", { method: "POST", json: body });
        router.replace(`/admin/eventos/${created.id}`);
        return;
      }
      await api(`/admin/events/${id}`, { method: "PUT", json: body });
      toast.show(status === "CANCELLED" ? "Evento cancelado. Avisamos por correo a los inscritos." : "Cambios guardados");
      setConfirmCancel(false);
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function upload(f: File) {
    setUploading(true);
    setErr(null);
    try {
      const body = new FormData();
      body.append("file", f);
      const r = await api<{ url: string }>("/admin/uploads?kind=eventos", { method: "POST", body });
      setForm((x) => ({ ...x!, image: r.url }));
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  async function act(r: Registration, action: "PAID" | "CONFIRMED" | "CANCELLED") {
    try {
      await api(`/admin/event-registrations/${r.id}`, { method: "PATCH", json: { action } });
      toast.show(action === "PAID" ? `Pago registrado (${r.code})` : action === "CONFIRMED" ? `Inscripción confirmada (${r.code})` : `Inscripción cancelada (${r.code})`);
      reload();
    } catch (e) {
      toast.show(errorMessage(e));
    }
  }

  const cancelled = data?.status === "CANCELLED";
  const regs = (data?.registrations ?? []).filter((r) => filter === "all" || r.status === "CONFIRMED" || r.holdActive);
  const confirmed = (data?.registrations ?? []).filter((r) => r.status === "CONFIRMED");
  const seats = confirmed.reduce((n, r) => n + r.seats, 0);
  const noGateway = data && Number(form.price) > 0 && !data.paymentMethods.some((m) => m.configured);

  return (
    <>
      <AdminTitle
        title={isNew ? "Nuevo evento" : data!.title}
        subtitle={
          isNew ? "Se crea como borrador: publícalo cuando esté listo." : (
            <span className="inline-flex flex-wrap items-center gap-2">
              <Badge tone={cancelled ? "danger" : data!.status === "PUBLISHED" ? "ok" : "neutral"}>{STATUS_LABEL[data!.status]}</Badge>
              {fmtDateTime(data!.startsAt)} · {seats}{data!.capacity ? ` / ${data!.capacity}` : ""} cupos confirmados
            </span>
          )
        }
        actions={
          <>
            <Link href="/admin/eventos" className="btn-ghost btn-sm">Volver</Link>
            {!isNew && data!.status !== "DRAFT" && <a href={`/eventos/${data!.slug}`} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm"><ExternalIcon className="h-4 w-4" /> Ver en el sitio</a>}
          </>
        }
      />
      <ErrorBox message={err} />
      {noGateway && <p className="mb-4 rounded-btn border border-oro/40 bg-oro/10 px-4 py-3 text-sm">No hay pasarelas de pago configuradas: las personas solo podrán apartar cupos para pagar en el restaurante (o escribir por WhatsApp si está desactivado).</p>}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Panel title="Información">
          <fieldset disabled={cancelled} className="grid gap-4 sm:grid-cols-2">
            <Field label="Título"><input required className="field" value={form.title} onChange={set("title")} /></Field>
            <Field label="Título en inglés"><input className="field" value={form.titleEn} onChange={set("titleEn")} placeholder="Opcional" /></Field>
            <Field label="Enlace" hint={`/eventos/${form.slug || "…"}`} className="sm:col-span-2">
              <input className="field" value={form.slug} onChange={(e) => { setSlugTouched(true); set("slug")(e); }} />
            </Field>
            <Field label="Resumen (tarjeta de la agenda)"><textarea className="field-area min-h-20" maxLength={220} value={form.summary} onChange={set("summary")} /></Field>
            <Field label="Resumen en inglés"><textarea className="field-area min-h-20" maxLength={220} value={form.summaryEn} onChange={set("summaryEn")} /></Field>
            <Field label="Descripción" hint="Separa los párrafos con una línea en blanco"><textarea className="field-area min-h-40" value={form.description} onChange={set("description")} /></Field>
            <Field label="Descripción en inglés"><textarea className="field-area min-h-40" value={form.descriptionEn} onChange={set("descriptionEn")} /></Field>
            <Field label="Foto (URL)" className="sm:col-span-2">
              <div className="flex gap-2">
                <input className="field flex-1" value={form.image} onChange={set("image")} placeholder="https://…" />
                <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="sr-only" id="ev-img" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                <label htmlFor="ev-img" className={cx("btn-outline btn-sm h-12 cursor-pointer", uploading && "pointer-events-none opacity-60")}>{uploading ? "Subiendo…" : "Subir"}</label>
              </div>
            </Field>
            {form.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.image} alt="" className="aspect-[16/9] w-full rounded-btn object-cover sm:col-span-2 sm:max-w-sm" />
            )}
          </fieldset>
        </Panel>

        <div className="space-y-6">
          <Panel title="Fecha, cupos y valor">
            <fieldset disabled={cancelled} className="grid grid-cols-2 gap-4">
              <Field label="Fecha" className="col-span-2"><input type="date" className="field" value={form.date} onChange={set("date")} /></Field>
              <Field label="Empieza"><input type="time" className="field" value={form.start} onChange={set("start")} /></Field>
              <Field label="Termina"><input type="time" className="field" value={form.end} onChange={set("end")} /></Field>
              <Field label="Valor por persona" hint="0 = entrada libre"><input inputMode="numeric" className="field" value={form.price} onChange={set("price")} /></Field>
              <Field label="Cupos" hint="Vacío = sin límite"><input type="number" min={1} className="field" value={form.capacity} onChange={set("capacity")} /></Field>
              <Field label="Sede" className="col-span-2">
                <select className="field" value={form.locationId} onChange={set("locationId")}>
                  <option value="">Sin sede</option>
                  {locations?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </Field>
              {!cancelled && (
                <Field label="Estado" className="col-span-2">
                  <select className="field" value={form.status} onChange={set("status")}>
                    <option value="DRAFT">Borrador (no se ve en el sitio)</option>
                    <option value="PUBLISHED">Publicado</option>
                  </select>
                </Field>
              )}
            </fieldset>
            {!cancelled && <button onClick={() => save()} disabled={saving} className="btn-primary mt-5 w-full">{saving ? "Guardando…" : isNew ? "Crear evento" : "Guardar cambios"}</button>}
          </Panel>

          {!isNew && !cancelled && (
            <Panel title="Zona de riesgo">
              {confirmCancel ? (
                <div className="space-y-3">
                  <p className="text-sm">Se cancelan {confirmed.length} inscripciones y les enviamos un correo. Los pagos en línea se reembolsan desde la pasarela.</p>
                  <div className="flex gap-2">
                    <button onClick={() => save("CANCELLED")} disabled={saving} className="btn btn-sm bg-danger text-white hover:opacity-90">Sí, cancelar evento</button>
                    <button onClick={() => setConfirmCancel(false)} className="btn-ghost btn-sm">No</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setConfirmCancel(true)} className="btn-outline btn-sm">Cancelar evento</button>
                  {data!.registrations.length === 0 && (
                    <button
                      onClick={async () => {
                        try {
                          await api(`/admin/events/${id}`, { method: "DELETE" });
                          router.replace("/admin/eventos");
                        } catch (e) {
                          setErr(errorMessage(e));
                        }
                      }}
                      className="btn-ghost btn-sm text-danger"
                    >
                      <TrashIcon className="h-4 w-4" /> Borrar
                    </button>
                  )}
                </div>
              )}
            </Panel>
          )}
        </div>
      </div>

      {!isNew && (
        <Panel
          className="mt-6"
          title={`Inscripciones (${confirmed.length})`}
          description="«Pagando» = la persona está en la pasarela; el cupo se libera si no paga a tiempo."
          actions={
            <div className="flex gap-2">
              <select aria-label="Filtrar" className="field h-9 py-0 text-[13px]" value={filter} onChange={(e) => setFilter(e.target.value as "active" | "all")}>
                <option value="active">Activas</option>
                <option value="all">Todas</option>
              </select>
              <button onClick={() => downloadCsv(data!)} className="btn-outline btn-sm h-9">Descargar CSV</button>
            </div>
          }
        >
          {regs.length === 0 ? (
            <p className="text-sm text-muted">Aún no hay inscripciones.</p>
          ) : (
            <div className="-mx-5 -mb-5 overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="border-y border-line text-left text-[12px] text-muted">
                  <tr><th className="px-5 py-2.5">Código</th><th className="px-3">Nombre</th><th className="px-3">Cupos</th><th className="px-3">Pago</th><th className="px-3">Estado</th><th className="px-5 text-right">Acciones</th></tr>
                </thead>
                <tbody>
                  {regs.map((r) => (
                    <tr key={r.id} className={cx("border-b border-line last:border-0", r.status === "CANCELLED" && "text-muted")}>
                      <td className="px-5 py-3 font-mono text-[13px]">{r.code}</td>
                      <td className="px-3 py-3">
                        <p className="font-semibold">{r.name}</p>
                        <p className="text-[12px] text-muted">{r.email} · {r.phone}</p>
                      </td>
                      <td className="px-3 py-3 tabular-nums">{r.seats}</td>
                      <td className="px-3 py-3">
                        {r.total ? <>{formatCop(r.total)}<p className="text-[12px] text-muted">{r.paymentMethod ? METHOD[r.paymentMethod] : ""}{r.paidAt ? " · pagado" : ""}</p></> : "Gratis"}
                      </td>
                      <td className="px-3 py-3">
                        {r.status === "CONFIRMED" ? <Badge tone="ok">Confirmada</Badge> : r.status === "CANCELLED" ? <Badge tone="danger">Cancelada</Badge> : <Badge tone="warn">{r.holdActive ? "Pagando" : "Pago vencido"}</Badge>}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {r.status !== "CANCELLED" && r.total > 0 && !r.paidAt && <button onClick={() => act(r, "PAID")} className="btn-ghost btn-sm h-8">Marcar pagado</button>}
                        {r.status === "PENDING_PAYMENT" && <button onClick={() => act(r, "CONFIRMED")} className="btn-ghost btn-sm h-8">Confirmar</button>}
                        {r.status !== "CANCELLED" && <button onClick={() => act(r, "CANCELLED")} className="btn-ghost btn-sm h-8 text-danger">Cancelar</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
      {toast.node}
    </>
  );
}
