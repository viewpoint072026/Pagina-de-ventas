import { daySlots, durationFor, fits, hoursFor, occupied, slotMinutes, type AreaCap, type Booking } from "./availability";
import { bogotaDayRange } from "../restaurant/time";

const WEEK = [[{ open: "08:00", close: "17:00" }], [], [], [], [], [{ open: "07:30", close: "01:00" }], [{ open: "12:00", close: "15:00" }, { open: "18:00", close: "22:00" }]];
const day = bogotaDayRange("2026-12-19").start; // sábado
const at = (hhmm: string) => new Date(`2026-12-19T${hhmm}:00-05:00`);
const salon: AreaCap = { id: "salon", capacity: 10, maxPartySize: 6, active: true };
const barra: AreaCap = { id: "barra", capacity: 4, maxPartySize: 2, active: true };

describe("horario del día", () => {
  it("usa el turno semanal o la fecha especial", () => {
    expect(hoursFor("2026-12-19", WEEK).shifts).toHaveLength(2);
    expect(hoursFor("2026-12-21", WEEK).closed).toBe(true); // lunes sin turnos
    expect(hoursFor("2026-12-19", WEEK, { closed: true, open: null, close: null, note: "Navidad" })).toEqual({ closed: true, shifts: [], note: "Navidad" });
    expect(hoursFor("2026-12-19", WEEK, { closed: false, open: "07:00", close: "16:00" }).shifts).toEqual([{ open: "07:00", close: "16:00" }]);
  });

  it("genera franjas cada 30 minutos hasta una hora antes del cierre", () => {
    expect(slotMinutes([{ open: "12:00", close: "15:00" }]).length).toBe(5); // 12:00 … 14:00
    expect(slotMinutes([{ open: "12:15", close: "14:00" }])).toEqual([750, 780]); // 12:30 y 13:00
    const late = slotMinutes([{ open: "22:00", close: "01:00" }]);
    expect(late.at(-1)).toBe(24 * 60); // 00:00 del día siguiente, todavía de esta fecha
  });
});

describe("capacidad por zona", () => {
  it("una reserva ocupa la zona durante toda su duración", () => {
    const b: Booking[] = [{ areaId: "salon", startsAt: at("19:00"), durationMin: 120, partySize: 4 }];
    expect(occupied("salon", at("20:30"), 30, b)).toBe(4);
    expect(occupied("salon", at("21:00"), 30, b)).toBe(0);
    expect(occupied("barra", at("19:00"), 30, b)).toBe(0);
  });

  it("revisa el peor momento de la estadía y el grupo máximo", () => {
    const b: Booking[] = [{ areaId: "salon", startsAt: at("20:00"), durationMin: 120, partySize: 8 }];
    expect(fits(salon, at("19:00"), 2, b)).toBe(true); // 2 + 8 = 10
    expect(fits(salon, at("19:00"), 3, b)).toBe(false); // a las 20:00 serían 11
    expect(fits(salon, at("17:00"), 3, b)).toBe(true); // termina a las 19:00
    expect(fits(barra, at("19:00"), 3, [])).toBe(false); // grupo mayor al de la barra
    expect(fits({ ...salon, active: false }, at("19:00"), 2, [])).toBe(false);
  });

  it("la duración crece con el grupo", () => {
    expect([durationFor(2), durationFor(4), durationFor(8)]).toEqual([90, 120, 150]);
  });
});

describe("franjas del día", () => {
  const hours = hoursFor("2026-12-19", WEEK);
  it("lista las zonas en que cabe el grupo y omite lo que ya pasó", () => {
    const slots = daySlots({ dayStart: day, hours, areas: [salon, barra], bookings: [], partySize: 2, now: at("12:10") });
    expect(slots[0].time).toBe("13:30"); // 12:10 + 60 min de anticipación
    expect(slots[0].areaIds).toEqual(["salon", "barra"]);
    expect(slots.map((s) => s.time)).toContain("21:00");
    expect(slots.map((s) => s.time)).not.toContain("21:30");
  });

  it("marca sin cupo cuando la zona está llena", () => {
    const full: Booking[] = [{ areaId: "barra", startsAt: at("19:00"), durationMin: 90, partySize: 4 }];
    const s = daySlots({ dayStart: day, hours, areas: [barra], bookings: full, partySize: 2, now: at("08:00") }).find((x) => x.time === "19:00")!;
    expect(s.areaIds).toEqual([]);
  });

  it("no da franjas un día cerrado", () => {
    expect(daySlots({ dayStart: day, hours: { closed: true, shifts: [] }, areas: [salon], bookings: [], partySize: 2, now: at("08:00") })).toEqual([]);
  });
});
