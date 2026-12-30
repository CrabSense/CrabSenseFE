import assert from "node:assert/strict";
import test from "node:test";
import { cardFormat } from "../src/components/dashboard/stats/dashboardCards.js";
import { getDashboardPeriodRange } from "../src/utils/dashboardPeriod.js";
import {
  kpiChange, kpiValue, eligibleLots, kpiMetrics, validKpis, kpiMatches, kpiPath, validKpiPage,
} from "../src/components/dashboard/stats/productionKpis.js";

test("Six metrics use percentage points for rates and relative percentages for weight", () => {
  assert.equal(kpiMetrics(vi => vi).length, 6);
  assert.deepEqual(kpiChange("survivalRate", 75, 70), { amount: 5, direction: "up", tone: "good", relative: false });
  assert.deepEqual(kpiChange("moltingRate", 75, 80), { amount: 5, direction: "down", tone: "bad", relative: false });
  assert.deepEqual(kpiChange("totalHarvestWeightKg", .421, .4), { amount: 5.25, direction: "up", tone: "good", relative: true });
  assert.equal(kpiChange("mortalityRate", 25, 30).tone, "good");
  assert.equal(kpiChange("mortalityRate", 30, 25).tone, "bad");
  assert.equal(kpiChange("harvestRate", 75, 75).direction, "same");
});

test("No fabricated delta for missing values or a zero relative baseline", () => {
  assert.equal(kpiChange("harvestRate", 0, null), null);
  assert.equal(kpiChange("moltingAmongHarvestedRate", undefined, 75), null);
  assert.equal(kpiChange("totalHarvestWeightKg", .2, 0), null);
  assert.equal(kpiChange("totalHarvestWeightKg", 0, .2).amount, 100);
  assert.equal(kpiChange("harvestRate", 10, 0).amount, 10);
});

test("Localized weights keep grams and missing rates do not turn into zero", () => {
  const format = cardFormat("vi");
  assert.equal(kpiValue(format, "totalHarvestWeightKg", .421), "0,421 kg");
  assert.equal(kpiValue(format, "moltingRate", undefined), "—");
  assert.equal(kpiValue(format, "moltingRate", 0), "0%");
  assert.equal(kpiValue(format, "totalHarvestWeightKg", 0), "0 kg");
});

test("Only lots in the selected area are offered", () => {
  const lots = [{ id: "b", farmingAreaIds: ["b"] }, { id: "ab", farmingAreaIds: ["a", "b"] }];
  assert.deepEqual(eligibleLots(lots, "a"), [lots[1]]);
  assert.equal(eligibleLots(lots, null).length, 2);
});

test("Review drawer rejects stale filters, areas, invalid chronology and unverified rates", () => {
  const current = {
    totalCrabs: 1, survivalCrabs: 1, moltedCrabs: 1, harvestedCrabs: 1, deadCrabs: 0, missingCrabs: 0,
    moltedBeforeHarvestCount: 0, pendingReconciliationCount: 1, missingWeightCount: 0, totalHarvestWeightKg: .1,
    survivalRate: 100, moltingRate: 100, harvestRate: 100, mortalityRate: 0,
    startUtc: "2026-11-30T17:00:00Z", endUtcExclusive: "2026-12-31T17:00:00Z", fromDate: "2026-12-01", toDate: "2026-12-31",
  };
  const base = { timeZone: "Asia/Ho_Chi_Minh", scopeVersion: "area:A", farmingAreaId: "A", crabLotId: "L", periodType: "month", current };
  const item = kpiMetrics(vi => vi).find(metric => metric.key === "moltingAmongHarvestedRate");
  const filter = { metric: item.key, period: "current", status: "review", page: 1, pageSize: 10, search: "" };
  const row = { crabId: "C", areaId: "A", boxId: "b", boxCode: "B", status: "review", included: false,
    harvestedAt: "2026-12-17T07:00:00Z", moltedAt: "2026-12-17T07:00:20Z" };
  const data = { ...base, filter, summary: current, asOfUtc: "2027-01-01T00:00:00Z", totalCount: 1, voucherCount: 0, hasMore: false, items: [row] };
  const valid = change => validKpiPage({ ...data, ...change }, base, filter, item);
  assert.equal(valid({}), true);
  for (const change of [{ scopeVersion: "area:B" }, { crabLotId: "X" }, { filter: { ...filter, search: "old" } },
    { items: [{ ...row, areaId: "B" }] }, { items: [{ ...row, moltedAt: row.harvestedAt }] },
    { summary: { ...current, moltingAmongHarvestedRate: 0 } }, { items: [] }, { hasMore: true }]) {
    assert.equal(valid(change), false);
  }
  assert.equal(kpiMatches(current, { ...current }), true);
  assert.equal(kpiMatches(current, { ...current, pendingReconciliationCount: 0 }), false);
  assert.equal(kpiMatches(current, { ...current, totalHarvestWeightKg: null }), false);
});

test("Analytics links preserve the selected lot, calendar and area through a reload", () => {
  const snapshot = { fromDate: "2026-12-01", toDate: "2026-12-17" };
  const link = compare => new URL(kpiPath("A", "L", "month", "2026-12", snapshot, compare), "https://test.invalid");
  const params = { farmingAreaId: "A", periodType: "month", lot: "L", period: "2026-12" };
  assert.equal(link(false).pathname, "/analytics");
  assert.deepEqual(Object.fromEntries(link(false).searchParams), { ...params, ...snapshot });
  assert.deepEqual(Object.fromEntries(link(true).searchParams), { ...params, view: "compare-lots" });
  assert.equal(kpiPath(null, null, "all", "2026-12"), "/analytics?farmingAreaId=all&periodType=all");
  const back = kpiPath("A", "L", "week", "2024-W01");
  assert.ok(back.endsWith("&fromDate=2024-01-01&toDate=2024-01-07"));
  assert.ok(kpiPath("A", "L", "month", null, snapshot).includes("&period=2026-12&"));
});

test("Reject stale areas, lots, calendar periods, impossible denominators and unverified percentages", () => {
  const range = getDashboardPeriodRange("month", "2024-03");
  const row = {
    totalCrabs: 1, survivalCrabs: 1, moltedCrabs: 1, harvestedCrabs: 1, deadCrabs: 0, missingCrabs: 0,
    moltedBeforeHarvestCount: 0, pendingReconciliationCount: 1, missingWeightCount: 0, totalHarvestWeightKg: .1,
    survivalRate: 100, moltingRate: 100, harvestRate: 100, mortalityRate: 0,
  };
  const data = {
    farmingAreaId: "a", crabLotId: "l", periodType: "month", timeZone: "Asia/Ho_Chi_Minh",
    current: { ...row, startUtc: range.periodStartUtc, endUtcExclusive: range.periodEndUtc, fromDate: "2024-03-01", toDate: "2024-03-31" },
    previous: { ...row, startUtc: "2024-01-31T17:00:00Z", endUtcExclusive: range.periodStartUtc, fromDate: "2024-02-01", toDate: "2024-02-29" },
  };
  const valid = item => validKpis(item, "a", "l", "month", range);
  assert.equal(valid(data), true);
  assert.equal(valid({ ...data, farmingAreaId: "b" }), false);
  assert.equal(valid({ ...data, crabLotId: "x" }), false);
  assert.equal(valid({ ...data, previous: null }), false);
  for (const change of [{ moltingAmongHarvestedRate: 0 }, { totalCrabs: 0 }, { deadCrabs: 2 }, { mortalityRate: 101 },
    { startUtc: "2024-02-01T17:00:00Z" }, { missingWeightCount: 1 }]) {
    assert.equal(valid({ ...data, current: { ...data.current, ...change } }), false);
  }
});
