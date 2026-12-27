/** Los precios se guardan como enteros en pesos colombianos (COP no usa centavos en la práctica). */
const fmt = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
export const formatCop = (value: number) => fmt.format(value).replace(/ /g, " ");

/** Porcentaje de descuento redondeado entre el precio anterior y el actual. */
export const discountPercent = (price: number, compareAt?: number | null) =>
  compareAt && compareAt > price ? Math.round(((compareAt - price) / compareAt) * 100) : 0;
