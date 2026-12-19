/** Une clases condicionales: cx("a", cond && "b"). */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/** Pesos colombianos sin decimales: $ 34.000. */
const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
export const formatCop = (value: number) => cop.format(value).replace(/\u00a0/g, " ");

/** Fecha corta en español con la zona de Bogotá: «vie 19 dic». */
export function formatDay(isoOrYmd: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(isoOrYmd) ? new Date(`${isoOrYmd}T12:00:00-05:00`) : new Date(isoOrYmd);
  return new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", ...opts }).format(d).replace(/\./g, "");
}
