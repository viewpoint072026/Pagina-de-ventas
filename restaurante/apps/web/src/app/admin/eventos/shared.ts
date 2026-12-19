/** Tipos y utilidades compartidas por las páginas de eventos del panel. */
export type AdminEvent = {
  id: string; slug: string; title: string; titleEn: string | null; summary: string; summaryEn: string | null; description: string; descriptionEn: string | null;
  image: string | null; locationId: string | null; startsAt: string; endsAt: string; price: number; capacity: number | null; status: "DRAFT" | "PUBLISHED" | "CANCELLED"; isDemo: boolean;
  location: { name: string } | null;
};

export const STATUS_LABEL = { DRAFT: "Borrador", PUBLISHED: "Publicado", CANCELLED: "Cancelado" } as const;
export const STATUS_TONE = { DRAFT: "neutral", PUBLISHED: "ok", CANCELLED: "danger" } as const;

/** ISO → valores de <input type="date"> y "time" en hora de Bogotá. */
export function splitBogota(iso: string) {
  const d = new Date(new Date(iso).getTime() - 5 * 3_600_000).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
}
/** Fecha y hora de Bogotá → ISO. Si la hora de fin es menor que la de inicio, termina al día siguiente. */
export function joinBogota(date: string, time: string, after?: string) {
  let at = new Date(`${date}T${time}:00-05:00`);
  if (after && at <= new Date(after)) at = new Date(at.getTime() + 86_400_000);
  return at.toISOString();
}

export const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso)).replace(/\./g, "").replace(/\u202f|\u00a0/g, " ");
