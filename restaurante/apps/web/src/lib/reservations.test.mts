import assert from "node:assert/strict";
import { test } from "node:test";
import type { WeeklyHours } from "./hours.ts";
import { buildIcs, googleCalendarUrl, groupSlots, PHONE_RULE, upcomingDays } from "./reservations.ts";

const H: WeeklyHours = [[{ open: "08:00", close: "17:00" }], [], [{ open: "07:00", close: "22:00" }], [{ open: "07:00", close: "22:00" }], [{ open: "07:00", close: "22:00" }], [{ open: "07:00", close: "02:00" }], [{ open: "07:00", close: "02:00" }]];

test("los próximos días marcan cierres semanales y festivos", () => {
  const days = upcomingDays(H, [{ date: "2026-12-25", closed: true, note: "Navidad" }], 7, new Date("2026-12-19T15:00:00Z"));
  assert.equal(days[0].date, "2026-12-19");
  assert.equal(days.find((d) => d.date === "2026-12-21")!.closed, true); // lunes
  assert.deepEqual(days.find((d) => d.date === "2026-12-25"), { date: "2026-12-25", closed: true, note: "Navidad" });
  assert.equal(days.find((d) => d.date === "2026-12-22")!.closed, false);
});

test("agrupa las franjas por momento del día, con la madrugada en la noche", () => {
  const g = groupSlots(["08:00", "11:30", "12:00", "16:30", "17:00", "23:30", "00:00", "01:00"].map((time) => ({ time })));
  assert.deepEqual(g.map((x) => [x.moment, x.slots.length]), [["morning", 2], ["afternoon", 2], ["evening", 4]]);
  assert.deepEqual(groupSlots([{ time: "19:00" }]).map((x) => x.moment), ["evening"]);
});

test("arma el .ics y el enlace de Google Calendar en UTC", () => {
  const r = { code: "CL-ABC234", startsAt: "2026-12-20T00:00:00.000Z", durationMin: 90, title: "Mesa en Casa Leña", location: "Calle 1, Bogotá", description: "Código CL-ABC234; 2 personas" };
  const ics = buildIcs(r, new Date("2026-12-19T00:00:00Z"));
  assert.match(ics, /DTSTART:20261220T000000Z/);
  assert.match(ics, /DTEND:20261220T013000Z/);
  assert.match(ics, /LOCATION:Calle 1\\, Bogotá/);
  assert.match(ics, /DESCRIPTION:Código CL-ABC234\\; 2 personas/);
  assert.ok(ics.includes("\r\n"));
  assert.match(googleCalendarUrl(r), /dates=20261220T000000Z%2F20261220T013000Z/);
});

test("valida celulares colombianos como la API", () => {
  for (const ok of ["3001234567", "+573001234567", "573001234567", "6015550123"]) assert.ok(PHONE_RULE.test(ok), ok);
  for (const bad of ["300123456", "1234567890", "+1 3001234567"]) assert.ok(!PHONE_RULE.test(bad), bad);
});
