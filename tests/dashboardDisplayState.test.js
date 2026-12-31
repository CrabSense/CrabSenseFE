import test from "node:test";
import assert from "node:assert/strict";
import { displayState, normalizeOverview } from "../src/utils/dashboardDataState.js";

function counts() {
  return Object.fromEntries(["livingCrabs", "moltedCrabs", "unmoltedCrabs", "totalBoxes",
    "occupiedBoxes", "availableBoxes", "totalDevices", "onlineDevices", "offlineDevices",
    "maintenanceDevices", "errorDevices", "unknownDevices", "openAlerts", "criticalAlerts",
    "acknowledgeableAlerts", "stockedToday", "stockedLotsToday", "moltedToday", "harvestedToday",
    "harvestWeightTodayKg", "deathsToday"].map(field => [field, 0]).concat([["alertGroups", []]]));
}
const connected = { enabled: true, online: true, denied: false };

test("true zero, missing count, missing weight and inconsistent subcounts stay distinct", () => {
  const ready = normalizeOverview(counts());
  assert.deepEqual(ready.unavailableSections, []);
  assert.equal(ready.openAlerts, 0);
  assert.equal(ready.occupancyRate, null);
  const result = normalizeOverview({ ...counts(), unavailableSections: ["mortality"], harvestedToday: 1,
    missingWeightCount: 1, livingCrabs: 1, offlineDevices: 1 });
  assert.deepEqual(new Set(result.unavailableSections), new Set(["mortality", "devices", "crabs"]));
  assert.equal(result.deathsToday, null);
  assert.equal(result.unknownDevices, null);
  assert.equal(result.harvestedToday, 1);
  assert.equal(result.harvestWeightTodayKg, null);
  assert.equal(result.occupiedBoxes, 0);
});

test("failed alert lookup cannot produce an all-clear message", () => {
  const result = normalizeOverview({ ...counts(), unavailableSections: ["alerts"] });
  assert.equal(result.alertGroups, null);
  assert.equal(result.openAlerts, null);
  assert.equal(normalizeOverview({ ...counts(), alertGroups: [null] }).alertGroups, null);
  assert.throws(() => normalizeOverview({}));
});

test("first read, retained data after failure, two-interval expiry and access revocation", () => {
  const state = (previous, now, patch) => displayState(previous, { ...connected, ...patch }, now);
  assert.equal(state(null, 0).status, "loading");
  assert.equal(state(null, 0, { online: false }).loading, false);
  const result = { data: counts(), staleAt: 60000, dayEnd: 90000, fetchedAt: new Date().toISOString() };
  assert.equal(state({ ...result, pending: true }, 1).status, "refreshing");
  const failed = state({ ...result, failed: true }, 30000);
  assert.equal(failed.status, "error");
  assert.equal(failed.data, result.data);
  assert.equal(failed.readOnly, true);
  assert.equal(state(result, 60000).status, "stale");
  assert.equal(state(result, 70000, { online: false }).status, "offline");
  assert.equal(state(result, 70000, { denied: true }).data, undefined);
  assert.equal(state(result, 70000, { enabled: false }).data, undefined);
  assert.equal(state(result, 90000, { online: false }).data, undefined);
});

test("age is measured from the snapshot, not historical devices or production events", () => {
  const data = { dataStatus: "stale", asOfUtc: new Date().toISOString(), sourceUpdatedAtUtc: new Date(0).toISOString() };
  assert.equal(displayState({ data, staleAt: 10000 }, connected, 1).status, "ready");
  assert.equal(displayState({ data: { ...data, unavailableSections: ["stocking"] } }, connected, 1).status, "partial");
});
