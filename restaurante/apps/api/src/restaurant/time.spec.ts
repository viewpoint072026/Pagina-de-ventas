import { bogotaDate, bogotaDayRange, bogotaTime, shiftsError } from "./time";

describe("horas de Bogotá", () => {
  it("convierte instantes a la fecha y hora local", () => {
    expect(bogotaDate(new Date("2026-12-17T03:30:00Z"))).toBe("2026-12-16");
    expect(bogotaDate(new Date("2026-12-17T03:30:00Z"), 1)).toBe("2026-12-17");
    expect(bogotaTime(new Date("2026-12-17T03:30:00Z"))).toBe("22:30");
  });

  it("calcula el rango UTC de un día local", () => {
    const { start, end } = bogotaDayRange("2026-12-16");
    expect(start.toISOString()).toBe("2026-12-16T05:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-17T05:00:00.000Z");
  });
});

describe("validación de turnos", () => {
  it("acepta turnos partidos y uno final después de medianoche", () => {
    expect(shiftsError([{ open: "07:00", close: "15:00" }, { open: "18:00", close: "02:00" }])).toBeNull();
    expect(shiftsError([])).toBeNull();
  });

  it("rechaza formatos inválidos, turnos vacíos y cruces", () => {
    expect(shiftsError([{ open: "7:00", close: "15:00" }])).toMatch(/HH:MM/);
    expect(shiftsError([{ open: "24:00", close: "15:00" }])).toMatch(/HH:MM/);
    expect(shiftsError([{ open: "10:00", close: "10:00" }])).toMatch(/iguales/);
    expect(shiftsError([{ open: "07:00", close: "15:00" }, { open: "14:00", close: "20:00" }])).toMatch(/se cruzan/);
    expect(shiftsError([{ open: "22:00", close: "02:00" }, { open: "23:00", close: "23:30" }])).toMatch(/medianoche|se cruzan/);
  });
});
