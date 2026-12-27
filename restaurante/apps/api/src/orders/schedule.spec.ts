import type { DayHours } from "../reservations/availability";
import { orderSlots } from "./schedule";

const at = (s: string) => new Date(`${s}:00-05:00`);
const open = (o: string, c: string) => (): DayHours => ({ closed: false, shifts: [{ open: o, close: c }] });

describe("Horario de pedidos", () => {
  it("abierto: ofrece «lo antes posible» y horas desde que alcanza la preparación", () => {
    const r = orderSlots(open("07:00", "22:00"), 25, at("2026-12-28T12:10"));
    expect(r.asap).toBe(true);
    expect(r.days[0]).toMatchObject({ date: "2026-12-28" });
    expect(r.days[0].slots[0].time).toBe("13:00");
    expect(r.days[0].slots.at(-1)!.time).toBe("22:00");
    expect(r.days[1].slots[0].time).toBe("07:30");
    expect(r.days).toHaveLength(7);
  });

  it("cerca del cierre ya no recibe pedidos para ya", () => {
    expect(orderSlots(open("07:00", "22:00"), 25, at("2026-12-28T21:40")).asap).toBe(true);
    expect(orderSlots(open("07:00", "22:00"), 25, at("2026-12-28T21:41")).asap).toBe(false);
  });

  it("el turno de ayer sigue abierto después de medianoche", () => {
    const r = orderSlots(open("18:00", "01:00"), 25, at("2026-12-29T00:10"));
    expect(r.asap).toBe(true);
    expect(r.days[0]).toEqual({ date: "2026-12-28", slots: [{ at: at("2026-12-29T01:00").toISOString(), time: "01:00" }] });
  });

  it("un día cerrado no aparece", () => {
    const r = orderSlots((d) => (d === "2026-12-28" ? { closed: true, shifts: [] } : open("07:00", "22:00")()), 25, at("2026-12-28T12:00"));
    expect(r.asap).toBe(false);
    expect(r.days[0].date).toBe("2026-12-29");
  });
});
