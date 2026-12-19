import assert from "node:assert/strict";
import { test } from "node:test";
import { bogotaDate, formatShifts, formatTime, groupHours, openStatus, shiftsOn, type WeeklyHours } from "./hours.ts";

const H: WeeklyHours = [
  [{ open: "08:00", close: "17:00" }], // domingo
  [], // lunes cerrado
  [{ open: "07:00", close: "22:00" }],
  [{ open: "07:00", close: "22:00" }],
  [{ open: "07:00", close: "22:00" }],
  [{ open: "07:00", close: "02:00" }], // viernes hasta las 2 a. m.
  [{ open: "07:00", close: "02:00" }],
];

// Bogotá = UTC−5. 2026-12-16 es miércoles.
const at = (iso: string) => new Date(`${iso}-05:00`);

test("abierto en horario normal", () => {
  assert.deepEqual(openStatus(H, at("2026-12-16T12:30:00")), { open: true, closesAt: "22:00" });
});

test("cerrado antes de abrir el mismo día", () => {
  assert.deepEqual(openStatus(H, at("2026-12-16T06:15:00")), { open: false, opensAt: "07:00", opensInDays: 0, opensDay: 3 });
});

test("cerrado al final del día: abre mañana", () => {
  assert.deepEqual(openStatus(H, at("2026-12-16T22:00:00")), { open: false, opensAt: "07:00", opensInDays: 1, opensDay: 4 });
});

test("turno que cruza la medianoche", () => {
  // sábado 01:30 sigue abierto por el turno del viernes
  assert.deepEqual(openStatus(H, at("2026-12-19T01:30:00")), { open: true, closesAt: "02:00" });
  assert.deepEqual(openStatus(H, at("2026-12-18T23:59:00")), { open: true, closesAt: "02:00" });
});

test("salta los días cerrados", () => {
  // domingo 18:00 → lunes cerrado → abre martes
  assert.deepEqual(openStatus(H, at("2026-12-20T18:00:00")), { open: false, opensAt: "07:00", opensInDays: 2, opensDay: 2 });
});

test("usa la hora de Bogotá sin importar la zona del instante", () => {
  // 17:30 UTC = 12:30 en Bogotá
  assert.equal(openStatus(H, new Date("2026-12-16T17:30:00Z")).open, true);
  // 03:30 UTC del jueves = 22:30 del miércoles en Bogotá
  assert.equal(openStatus(H, new Date("2026-12-17T03:30:00Z")).open, false);
});

test("sin ningún día abierto", () => {
  const closed: WeeklyHours = [[], [], [], [], [], [], []];
  assert.equal(openStatus(closed, at("2026-12-16T12:00:00")).open, false);
});

test("formato de hora por idioma", () => {
  assert.equal(formatTime("22:00", "es"), "22:00");
  assert.equal(formatTime("22:00", "en"), "10:00 pm");
  assert.equal(formatTime("07:30", "en"), "7:30 am");
  assert.equal(formatTime("12:00", "en"), "12:00 pm");
  assert.equal(formatTime("00:00", "en"), "12:00 am");
});

test("agrupa días con el mismo horario desde el lunes", () => {
  assert.deepEqual(
    groupHours(H).map((g) => [g.from, g.to]),
    [[1, 1], [2, 4], [5, 6], [0, 0]],
  );
});

test("varios turnos en un día (cerrado entre almuerzo y cena)", () => {
  const split: WeeklyHours = [[], [], [], [{ open: "18:00", close: "23:00" }, { open: "07:00", close: "15:00" }], [], [], []];
  assert.deepEqual(openStatus(split, at("2026-12-16T09:00:00")), { open: true, closesAt: "15:00" });
  assert.deepEqual(openStatus(split, at("2026-12-16T16:00:00")), { open: false, opensAt: "18:00", opensInDays: 0, opensDay: 3 });
  assert.deepEqual(openStatus(split, at("2026-12-16T19:00:00")), { open: true, closesAt: "23:00" });
  assert.equal(formatShifts(split[3], "es"), "07:00 – 15:00 · 18:00 – 23:00");
});

test("una fecha especial cerrada reemplaza el horario semanal", () => {
  const special = [{ date: "2026-12-16", closed: true, note: "Cierre por inventario" }];
  assert.deepEqual(openStatus(H, at("2026-12-16T12:30:00"), special), { open: false, opensAt: "07:00", opensInDays: 1, opensDay: 4 });
  assert.deepEqual(shiftsOn(H, "2026-12-16", special), []);
});

test("una fecha especial con horario propio", () => {
  const special = [{ date: "2026-12-24", closed: false, open: "07:00", close: "16:00" }];
  // 24 de diciembre (jueves) cierra a las 16:00
  assert.deepEqual(openStatus(H, at("2026-12-24T15:00:00"), special), { open: true, closesAt: "16:00" });
  assert.equal(openStatus(H, at("2026-12-24T17:00:00"), special).open, false);
});

test("un cierre que cancela el turno de medianoche del día anterior", () => {
  // viernes 18 cerrado: el sábado 01:30 ya no cuenta como abierto
  assert.equal(openStatus(H, at("2026-12-19T01:30:00"), [{ date: "2026-12-18", closed: true }]).open, false);
});

test("fecha de Bogotá", () => {
  assert.equal(bogotaDate(new Date("2026-12-17T03:30:00Z")), "2026-12-16");
  assert.equal(bogotaDate(new Date("2026-12-17T03:30:00Z"), 1), "2026-12-17");
});
