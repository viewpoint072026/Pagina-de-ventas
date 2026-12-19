import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTime, groupHours, openStatus, type WeeklyHours } from "./hours.ts";

const H: WeeklyHours = [
  { open: "08:00", close: "17:00" }, // domingo
  null, // lunes cerrado
  { open: "07:00", close: "22:00" },
  { open: "07:00", close: "22:00" },
  { open: "07:00", close: "22:00" },
  { open: "07:00", close: "02:00" }, // viernes hasta las 2 a. m.
  { open: "07:00", close: "02:00" },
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
  const closed: WeeklyHours = [null, null, null, null, null, null, null];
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
