import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describePump, equipmentSnapshot, filterPumps, rasPath } from "../src/components/dashboard/ras-equipment/rasEquipment.js";

function overview(...inputs) {
  const equipment = inputs.map(([state, validForMs]) => ({
    id: randomUUID(), group: "SOURCE_PUMP", name: "Pump", location: "Tank",
    state, validForMs, reportedAt: validForMs ? new Date().toISOString() : null,
  }));
  return {
    farmingAreaId: randomUUID(), hasRasSystem: true, equipment,
    summary: { totalGroups: equipment.length, configuredGroups: equipment.length },
  };
}

test("RAS rejects another area, duplicates, and invalid groups instead of displaying a healthy zero", () => {
  const data = overview(["on", 5000], ["off", 3000]);
  assert.throws(() => equipmentSnapshot(data, randomUUID(), 0));
  assert.throws(() => equipmentSnapshot({}, data.farmingAreaId, 0));
  data.equipment[1].id = data.equipment[0].id;
  assert.throws(() => equipmentSnapshot(data, data.farmingAreaId, 0));
  data.equipment[1].id = randomUUID();
  data.equipment[1].state = "demo";
  assert.throws(() => equipmentSnapshot(data, data.farmingAreaId, 0));
});

test("RAS uses the remaining server lifetime, expires each signal and updates totals together", () => {
  const data = overview(["on", 5000], ["off", 3000], ["offline"], ["unknown"]);
  const read = elapsed => equipmentSnapshot(data, data.farmingAreaId, elapsed);
  const initial = read(100);
  assert.deepEqual(initial.equipment.map(row => row.state), ["offline", "unknown", "on", "off"]);
  assert.equal(initial.nextExpiry, 2900);
  const later = read(3000);
  assert.equal(later.nextExpiry, 2000);
  assert.equal(later.summary.off, 0);
  assert.equal(later.summary.on, 1);
  assert.equal(later.summary.unconfirmed, 2);
  assert.equal(later.equipment[1].state, "stale");
  assert.equal(later.equipment[1].reportedAt, data.equipment[1].reportedAt);
  const expired = read(5000);
  assert.equal(expired.nextExpiry, Infinity);
  assert.equal(expired.summary.unconfirmed, 3);
  assert.equal(expired.summary.offline, 1);
  assert.equal(expired.summary.configuredGroups, 4);
  assert.equal(data.equipment[0].state, "on");
});

test("RAS keeps unmapped and invalid readings out of confirmed states", () => {
  const data = overview(["unlinked"], ["unmapped"], ["config_changed"], ["unavailable"], ["on"], ["off", 2000]);
  data.equipment[5].reportedAt = null;
  data.summary.configuredGroups = 2;
  const snapshot = equipmentSnapshot(data, data.farmingAreaId, 0);
  assert.equal(snapshot.summary.unconfirmed, 6);
  assert.equal(snapshot.summary.offline, 0);
  assert.equal(snapshot.nextExpiry, Infinity);
  assert.equal(snapshot.equipment.filter(row => row.state === "unknown").length, 2);
});

test("RAS distinguishes no system from an empty system", () => {
  const data = overview();
  for (const hasRasSystem of [true, false]) {
    const result = equipmentSnapshot({ ...data, hasRasSystem }, data.farmingAreaId, 0);
    assert.equal(result.hasRasSystem, hasRasSystem);
    assert.equal(result.summary.totalGroups, 0);
  }
});

test("RAS excludes other devices from every total and preserves pump names and custom tank labels", () => {
  const data = overview(["on", 5000], ["unknown"], ["off", 5000], ["unlinked"], ["offline"]);
  const groups = ["DRUM", "SOURCE_PUMP", "AERATION", "SKIMMER", "SETTLING_PUMP"];
  data.equipment.forEach((p, i) => { p.group = groups[i]; });
  data.equipment[1].location = "Bể nguồn";
  const snapshot = equipmentSnapshot(data, data.farmingAreaId);
  assert.deepEqual(snapshot.summary, { totalGroups: 3, inventoryCount: 3, configuredGroups: 2,
    on: 0, off: 0, offline: 1, unconfirmed: 2 });
  assert.equal(snapshot.nextExpiry, Infinity);
  const pumps = snapshot.equipment.map(p => describePump(p, vi => vi));
  assert.deepEqual(pumps.map(p => p.title), ["Bơm bể lắng", "Bơm bể nguồn", "Skimmer"]);
  assert.equal(pumps[1].tank, "Bể nguồn / bể hồi");
  assert.equal(pumps[2].label, "Pump");
  assert.equal(pumps[2].tank, "Tank");
});

test("RAS filters combine search, output status and attention without changing the overview", () => {
  const data = overview(["on", 3000], ["stale"], ["offline"], ["unlinked"]);
  Object.assign(data.equipment[1], { group: "SKIMMER", name: "Bơm tách bọt DC9", controllerCode: "DC-001" });
  const pumps = data.equipment.map(p => describePump(p, vi => vi));
  const filter = (search = "", status = "", check = false) => filterPumps(pumps, { search, status, check });
  assert.deepEqual(filter("bom tach bot"), [pumps[1]]);
  assert.deepEqual(filter("dc-001", "unconfirmed", true), [pumps[1]]);
  assert.deepEqual(filter("", "", true), pumps.slice(1));
  assert.deepEqual(filter("", "unconfirmed"), [pumps[1], pumps[3]]);
  assert.deepEqual(filter("", "on", true), []);
  assert.equal(filter().length, 4);
});

test("RAS drawer navigation carries the exact area and related alert", () => {
  const area = randomUUID();
  const alert = randomUUID();
  for (const page of ["ras-management", "simulation-3d", "alerts"]) {
    const path = new URL(rasPath(page, area, page === "alerts" ? alert : null), "https://example.invalid");
    assert.equal(path.pathname, "/" + page);
    assert.equal(path.searchParams.get("farmingAreaId"), area);
    assert.equal(path.searchParams.get("alertId"), page === "alerts" ? alert : null);
  }
});
