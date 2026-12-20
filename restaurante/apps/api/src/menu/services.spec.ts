import { currentService, effectiveServices, soldOutUntil } from "./services";

const at = (hhmm: string, ymd = "2026-12-19") => new Date(`${ymd}T${hhmm}:00-05:00`);

describe("horarios de la carta", () => {
  it("elige el horario actual con la hora de Bogotá", () => {
    expect(currentService(at("07:15"))).toBe("CAFE");
    expect(currentService(at("11:29"))).toBe("CAFE");
    expect(currentService(at("11:30"))).toBe("ALMUERZO");
    expect(currentService(at("16:59"))).toBe("ALMUERZO");
    expect(currentService(at("20:00"))).toBe("CENA");
    expect(currentService(at("01:30"))).toBe("CENA");
    expect(currentService(at("05:00"))).toBe("CAFE");
  });

  it("un plato sin horarios hereda los de su categoría y nunca sale de ellos", () => {
    expect(effectiveServices([], ["CAFE"])).toEqual(["CAFE"]);
    expect(effectiveServices(["CENA"], [])).toEqual(["CENA"]);
    expect(effectiveServices(["CENA"], ["ALMUERZO", "CENA"])).toEqual(["CENA"]);
    expect(effectiveServices(["CAFE"], ["ALMUERZO", "CENA"])).toEqual(["ALMUERZO", "CENA"]);
    expect(effectiveServices([], [])).toEqual([]);
  });

  it("«agotado hoy» vence a las 5:00 del siguiente día de servicio", () => {
    expect(soldOutUntil(at("14:00")).toISOString()).toBe("2026-12-20T10:00:00.000Z");
    expect(soldOutUntil(at("23:50")).toISOString()).toBe("2026-12-20T10:00:00.000Z");
    expect(soldOutUntil(at("02:00", "2026-12-20")).toISOString()).toBe("2026-12-20T10:00:00.000Z");
  });
});
