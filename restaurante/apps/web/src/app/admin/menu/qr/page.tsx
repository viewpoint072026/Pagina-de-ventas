"use client";

import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { AdminTitle, ErrorBox, Field, Loading, Panel, useAdminData } from "@/components/admin/ui";
import { localizePath } from "@/i18n/routes";
import { MenuTabs, type AdminLocationLite } from "../shared";

const MAX_TABLES = 80;

type Code = { label: string; url: string; svg: string };

/**
 * Códigos QR para las mesas: cada uno abre el menú de la mesa (/menu/mesa?sede=…&mesa=…) en el
 * horario actual y con lo que se vende en esa sede. Se imprimen desde el navegador (una tarjeta por mesa).
 */
export default function AdminMenuQr() {
  const { data: locations, error } = useAdminData<AdminLocationLite[]>("/admin/locations");
  const [sede, setSede] = useState("");
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(12);
  const [lang, setLang] = useState<"es" | "en">("es");
  const [withGeneral, setWithGeneral] = useState(true);
  const [codes, setCodes] = useState<Code[] | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    if (locations && !sede) setSede((locations.find((l) => l.isMain) ?? locations[0])?.slug ?? "");
  }, [locations, sede]);

  const tables = useMemo(() => {
    const a = Math.max(1, Math.min(from, to));
    const b = Math.min(Math.max(from, to), a + MAX_TABLES - 1);
    return Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
  }, [from, to]);

  useEffect(() => {
    if (!origin || !sede) return;
    let alive = true;
    const path = localizePath("/menu/mesa", lang);
    const entries = [
      ...(withGeneral ? [{ label: lang === "en" ? "Menu" : "Menú", url: `${origin}${path}?sede=${encodeURIComponent(sede)}` }] : []),
      ...tables.map((n) => ({ label: lang === "en" ? `Table ${n}` : `Mesa ${n}`, url: `${origin}${path}?sede=${encodeURIComponent(sede)}&mesa=${n}` })),
    ];
    Promise.all(entries.map(async (e) => ({ ...e, svg: await QRCode.toString(e.url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c1a17", light: "#ffffff" } }) }))).then((c) => alive && setCodes(c));
    return () => {
      alive = false;
    };
  }, [origin, sede, tables, lang, withGeneral]);

  const location = locations?.find((l) => l.slug === sede);

  function download(c: Code) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([c.svg], { type: "image/svg+xml" }));
    a.download = `qr-${sede}-${c.label.toLowerCase().replace(/\s+/g, "-")}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      {/* Al imprimir solo salen las tarjetas. */}
      <style>{"@media print { body * { visibility: hidden; } #tarjetas-qr, #tarjetas-qr * { visibility: visible; } #tarjetas-qr { position: absolute; inset: 0; } @page { margin: 12mm; } }"}</style>
      <AdminTitle
        title="Menú"
        subtitle="Imprime un código por mesa: abre la carta del horario actual con lo que se vende en esa sede, sin descargar nada ni usar PDF."
        actions={<button type="button" className="btn-primary btn-sm" onClick={() => window.print()} disabled={!codes?.length}>Imprimir tarjetas</button>}
      />
      <MenuTabs />
      <ErrorBox message={error} />
      {!locations && !error && <Loading />}
      {locations && (
        <Panel title="Configuración" className="mb-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Sede">
              <select className="field" value={sede} onChange={(e) => setSede(e.target.value)}>
                {locations.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
              </select>
            </Field>
            <Field label="Desde la mesa"><input className="field" type="number" min={1} max={999} value={from} onChange={(e) => setFrom(Number(e.target.value) || 1)} /></Field>
            <Field label="Hasta la mesa" hint={`Máximo ${MAX_TABLES} por impresión`}><input className="field" type="number" min={1} max={999} value={to} onChange={(e) => setTo(Number(e.target.value) || 1)} /></Field>
            <Field label="Idioma de la carta">
              <select className="field" value={lang} onChange={(e) => setLang(e.target.value as "es" | "en")}>
                <option value="es">Español</option>
                <option value="en">Inglés</option>
              </select>
            </Field>
            <label className="flex items-end gap-2 pb-3 text-sm font-semibold">
              <input type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" checked={withGeneral} onChange={(e) => setWithGeneral(e.target.checked)} />
              Código general (entrada, vitrina)
            </label>
          </div>
          {codes?.[0] && <p className="mt-4 text-[13px] break-all text-muted">Ejemplo: <a href={codes[0].url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{codes[0].url}</a></p>}
        </Panel>
      )}
      {codes && (
        <div id="tarjetas-qr" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3">
          {codes.map((c) => (
            <figure key={c.url} className="card flex break-inside-avoid flex-col items-center p-4 text-center">
              <p className="h-display text-xl">{c.label}</p>
              <div className="my-3 w-full max-w-[180px]" dangerouslySetInnerHTML={{ __html: c.svg }} />
              <figcaption className="text-[12px] text-muted">{location?.name} · {lang === "en" ? "Scan to see the menu" : "Escanea para ver la carta"}</figcaption>
              <button type="button" className="btn-ghost btn-sm mt-2 print:hidden" onClick={() => download(c)}>Descargar SVG</button>
            </figure>
          ))}
        </div>
      )}
    </>
  );
}
