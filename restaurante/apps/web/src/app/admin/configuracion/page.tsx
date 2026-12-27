"use client";

import { useEffect, useRef, useState } from "react";
import { AdminTitle, ErrorBox, Field, Loading, Panel, Toggle, useAdminData, useToast } from "@/components/admin/ui";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";
import { THEME_CONFIG } from "@/lib/themes";

type Settings = {
  name: string; tagline: string; taglineEn: string | null; description: string; descriptionEn: string | null; cuisine: string; cuisineEn: string | null;
  type: "CASUAL" | "GOURMET" | "RAPIDA" | "CAFE"; logoUrl: string | null;
  email: string; phone: string; whatsapp: string; instagram: string | null; facebook: string | null; tiktok: string | null; googleReviewsUrl: string | null;
  legalName: string; nit: string;
  reservationsEnabled: boolean; deliveryEnabled: boolean; pickupEnabled: boolean; eventsEnabled: boolean; giftCardsEnabled: boolean;
  suggestedTipPercent: number; isDemo: boolean; updatedAt: string;
};

/** Cada tipo de restaurante activa un tema visual del sitio (ver la guía de estilo). */
const TYPES: { key: Settings["type"]; theme: keyof typeof THEME_CONFIG; name: string; text: string; swatch: string[] }[] = [
  { key: "CASUAL", theme: "casual", name: "Casual", text: "Crema, terracota y oliva. Destaca Reservar.", swatch: ["#f6f1e7", "#a34c19", "#5c6139"] },
  { key: "GOURMET", theme: "gourmet", name: "Gourmet", text: "Negro y oro viejo, letra elegante. Destaca Reservar y la degustación.", swatch: ["#100e0c", "#b8955a", "#f3ede2"] },
  { key: "RAPIDA", theme: "rapida", name: "Comida rápida", text: "Blanco, rojo y amarillo. Destaca Ordenar y el menú.", swatch: ["#ffffff", "#d7261e", "#ffc425"] },
  { key: "CAFE", theme: "cafe", name: "Café", text: "Crema clara y café, formas redondeadas. Destaca Ordenar.", swatch: ["#fbf7f0", "#6f4e37", "#6b7046"] },
];

const FIELDS = [
  "name", "tagline", "taglineEn", "description", "descriptionEn", "cuisine", "cuisineEn", "type", "logoUrl", "email", "phone", "whatsapp", "instagram", "facebook", "tiktok",
  "googleReviewsUrl", "legalName", "nit", "reservationsEnabled", "deliveryEnabled", "pickupEnabled", "eventsEnabled", "giftCardsEnabled", "suggestedTipPercent",
] as const;
type Form = Pick<Settings, (typeof FIELDS)[number]>;

export default function AdminSettings() {
  const { data, error: loadError } = useAdminData<Settings>("/admin/settings");
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const toast = useToast();

  useEffect(() => {
    if (!data) return;
    setForm(Object.fromEntries(FIELDS.map((k) => [k, data[k] ?? ""])) as unknown as Form);
    setIsDemo(data.isDemo);
  }, [data]);

  if (!form) return (<><AdminTitle title="Configuración" /><ErrorBox message={loadError} />{!loadError && <Loading />}</>);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const text = (k: keyof Form) => ({ value: String(form[k] ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value as never) });

  async function uploadLogo(f: File) {
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", f);
      const r = await api<{ url: string }>("/admin/uploads?kind=logo", { method: "POST", body });
      set("logoUrl", r.url);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
          const saved = await api<Settings>("/admin/settings", { method: "PUT", json: { ...form, suggestedTipPercent: Number(form.suggestedTipPercent) } });
          setIsDemo(saved.isDemo);
          toast.show("Configuración guardada. El sitio se actualiza en máximo un minuto.");
        } catch (err) {
          setError(errorMessage(err));
          window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
          setSaving(false);
        }
      }}
    >
      <AdminTitle
        title="Configuración"
        subtitle="Nombre, tipo de restaurante, contacto y módulos del sitio. Los cambios se ven en el sitio en máximo un minuto."
        actions={<button type="submit" disabled={saving} className="btn-primary btn-sm disabled:opacity-60">{saving ? "Guardando…" : "Guardar cambios"}</button>}
      />
      <ErrorBox message={error} />
      {isDemo && (
        <p className="mb-6 rounded-btn border border-oro/50 bg-oro/10 px-4 py-3 text-sm">
          Estos son datos de demostración. Al guardar por primera vez pasan a ser los datos reales del restaurante y desaparece el aviso «sitio de demostración» del pie.
        </p>
      )}

      <div className="space-y-6">
        <Panel title="Tipo de restaurante" description="Cambia la paleta, la tipografía, el botón principal (Reservar u Ordenar) y el orden del inicio.">
          <div role="radiogroup" aria-label="Tipo de restaurante" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TYPES.map((t) => (
              <button
                key={t.key}
                type="button"
                role="radio"
                aria-checked={form.type === t.key}
                onClick={() => set("type", t.key)}
                className={cx("rounded-card border p-4 text-left transition-colors", form.type === t.key ? "border-primary bg-primary/5 ring-2 ring-primary/30" : "border-line bg-surface hover:border-fg/30")}
              >
                <span className="flex gap-1.5" aria-hidden="true">
                  {t.swatch.map((c) => <span key={c} className="h-6 w-6 rounded-full border border-black/10" style={{ background: c }} />)}
                </span>
                <span className="mt-3 block font-semibold">{t.name}</span>
                <span className="mt-1 block text-[13px] text-muted">{t.text}</span>
                <span className="mt-2 block text-[12px] text-muted">Botón principal: {THEME_CONFIG[t.theme].primaryAction === "order" ? "Ordenar" : "Reservar"}</span>
              </button>
            ))}
          </div>
          <a href="/guia-de-estilo" target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-[13px] text-primary hover:underline">Ver los cuatro temas en la guía de estilo ↗</a>
        </Panel>

        <Panel title="Marca">
          <div className="grid gap-5 lg:grid-cols-2">
            <Field label="Nombre del restaurante"><input required className="field" {...text("name")} /></Field>
            <div>
              <span className="label">Logo</span>
              <div className="flex items-center gap-3">
                <div className="grid h-14 w-28 place-items-center overflow-hidden rounded-btn border border-line bg-surface-2">
                  {form.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- vista previa de la imagen subida
                    <img src={form.logoUrl} alt="Logo actual" className="max-h-12 max-w-24 object-contain" />
                  ) : (
                    <span className="text-[12px] text-muted">Sin logo</span>
                  )}
                </div>
                <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="sr-only" id="logo" onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
                <label htmlFor="logo" className={cx("btn-outline btn-sm cursor-pointer", uploading && "pointer-events-none opacity-60")}>{uploading ? "Subiendo…" : "Subir imagen"}</label>
                {form.logoUrl && <button type="button" className="btn-ghost btn-sm" onClick={() => set("logoUrl", "")}>Quitar</button>}
              </div>
              <p className="mt-1 text-[12px] text-muted">PNG, JPG, WebP o AVIF de máximo 5 MB, ideal con fondo transparente. Sin logo se usa el nombre con la llama.</p>
            </div>
            <Field label="Eslogan (español)"><input required className="field" {...text("tagline")} /></Field>
            <Field label="Eslogan (inglés)" hint="Si lo dejas vacío, el sitio en inglés muestra el texto en español."><input className="field" {...text("taglineEn")} /></Field>
            <Field label="Descripción (español)" hint="Se usa en Google y al compartir el sitio."><textarea className="field-area" maxLength={600} {...text("description")} /></Field>
            <Field label="Descripción (inglés)"><textarea className="field-area" maxLength={600} {...text("descriptionEn")} /></Field>
            <Field label="Tipos de cocina (español)" hint="Separados por comas. Google los usa para mostrar el restaurante en búsquedas como «comida colombiana cerca»."><input className="field" maxLength={120} placeholder="Colombiana, Parrilla, Café" {...text("cuisine")} /></Field>
            <Field label="Tipos de cocina (inglés)"><input className="field" maxLength={120} placeholder="Colombian, Grill, Coffee" {...text("cuisineEn")} /></Field>
          </div>
        </Panel>

        <Panel title="Contacto y redes" description="Se muestran en el encabezado, el pie, la barra móvil y el botón de WhatsApp.">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Teléfono"><input required className="field" inputMode="tel" {...text("phone")} /></Field>
            <Field label="WhatsApp" hint="57 + celular de 10 dígitos, p. ej. 573001234567."><input required className="field" inputMode="numeric" {...text("whatsapp")} /></Field>
            <Field label="Correo de contacto"><input required type="email" className="field" {...text("email")} /></Field>
            <Field label="Instagram (URL)"><input type="url" placeholder="https://www.instagram.com/…" className="field" {...text("instagram")} /></Field>
            <Field label="Facebook (URL)"><input type="url" className="field" {...text("facebook")} /></Field>
            <Field label="TikTok (URL)"><input type="url" className="field" {...text("tiktok")} /></Field>
            <Field label="Enlace para reseñas en Google" hint="Perfil de Google Business → Pedir reseñas." className="sm:col-span-2 lg:col-span-3"><input type="url" className="field" {...text("googleReviewsUrl")} /></Field>
          </div>
        </Panel>

        <Panel title="Módulos del sitio" description="Apaga lo que tu restaurante no ofrece: el sitio oculta esos botones y secciones.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Toggle label="Reservas" description="Formulario por pasos y lista de espera." checked={form.reservationsEnabled} onChange={(v) => set("reservationsEnabled", v)} />
            <Toggle label="Domicilios" description="Pedidos con zonas de entrega." checked={form.deliveryEnabled} onChange={(v) => set("deliveryEnabled", v)} />
            <Toggle label="Para recoger" description="Pedidos que el cliente recoge en la sede." checked={form.pickupEnabled} onChange={(v) => set("pickupEnabled", v)} />
            <Toggle label="Eventos" description="Calendario, inscripciones y eventos privados." checked={form.eventsEnabled} onChange={(v) => set("eventsEnabled", v)} />
            <Toggle label="Tarjetas de regalo" checked={form.giftCardsEnabled} onChange={(v) => set("giftCardsEnabled", v)} />
            <Field label="Propina sugerida en pedidos (%)" hint="0 para no sugerir propina. Siempre es opcional para el cliente.">
              <input type="number" min={0} max={30} className="field" value={form.suggestedTipPercent} onChange={(e) => set("suggestedTipPercent", Number(e.target.value))} />
            </Field>
          </div>
        </Panel>

        <Panel title="Datos legales" description="Aparecen en el pie del sitio y en los comprobantes.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Razón social"><input className="field" {...text("legalName")} /></Field>
            <Field label="NIT"><input className="field" {...text("nit")} /></Field>
          </div>
        </Panel>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">{saving ? "Guardando…" : "Guardar cambios"}</button>
        </div>
      </div>
      {toast.node}
    </form>
  );
}
