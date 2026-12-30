import assert from "node:assert/strict";
import test from "node:test";
import { analysisPath, blankFilters, matchesCard, validToday } from "../src/components/dashboard/production-today/productionToday.js";

function example() {
  const filter = { ...blankFilters, category: "harvest", page: 1, pageSize: 10 };
  const at = "2026-12-16T17:00:00Z";
  const item = { category: filter.category, crabId: "c", crabCode: "C", eventId: "E", boxId: "b", boxCode: "B",
    areaId: "a", occurredAt: at, harvestedAt: at, lotId: "l", voucher: { id: "v", code: "V" },
    weightGram: 210, requiresReview: true, moltedAt: "2026-12-16T17:00:20Z" };
  const data = { filter, scopeVersion: "area:a", farmingAreaId: "a", timeZone: "Asia/Ho_Chi_Minh",
    asOfUtc: "2026-12-16T17:05:00Z", date: "2026-12-17", totalCount: 1, hasMore: false,
    summary: { totalCrabs: 1, boxCount: 1, lotCount: 1, voucherCount: 1, unknownCauseCount: 0,
      harvestObservationCount: 0, pendingReconciliationCount: 1, totalWeightKg: .210, missingWeightCount: 0 },
    items: [item], lots: [{ id: "l", code: "L" }], vouchers: [item.voucher], sources: [], causes: [] };
  const valid = (overrides, f = filter) => validToday({ ...data, ...overrides }, "a", [{ id: "a" }], f);
  return { data, filter, valid, item };
}

test("Production today uses Vietnam day and rejects stale dates, scope, filters and unverified rows", () => {
  const { valid, filter, item } = example();
  assert.equal(valid({}), true);
  for (const bad of [{ date: "2026-12-16" }, { scopeVersion: "" }, { farmingAreaId: "other" },
    { filter: { ...filter, page: 2 } }, { items: [] }, { hasMore: true }, { vouchers: [] }]) {
    assert.equal(valid(bad), false);
  }
  for (const bad of [{ boxId: "" }, { areaId: "b" }, { moltedAt: item.harvestedAt }, { weightGram: -1 },
    { occurredAt: "2026-12-17T17:01:00Z" }, { voucher: { id: "wrong", code: "V" } }]) {
    assert.equal(valid({ items: [{ ...item, ...bad }] }), false);
  }
});

test("Search changes matching rows only and missing weight never represents zero", () => {
  const { data, valid, filter } = example();
  const query = { ...filter, search: "none" };
  const empty = { filter: query, items: [], totalCount: 0 };
  assert.equal(valid(empty, query), true);
  const summary = { ...data.summary, missingWeightCount: 1, totalWeightKg: null };
  assert.equal(valid({ ...empty, summary }, query), true);
  assert.equal(valid({ ...empty, summary: { ...summary, totalWeightKg: 0 } }, query), false);
  assert.equal(valid({ ...empty, filter }), false);
});

test("Daily card and drawer agree on weight, day, scope and voucher count", () => {
  const { data } = example();
  const base = { scopeVersion: "area:a", lastUpdated: data.asOfUtc, harvestedToday: 1,
    harvestVouchersToday: 1, harvestWeightTodayKg: .21, missingWeightCount: 0 };
  assert.equal(matchesCard(data, base), true);
  for (const changes of [{ scopeVersion: "area:b" }, { lastUpdated: "2026-12-17T17:00:00Z" },
    { harvestWeightTodayKg: 0 }, { harvestedToday: 2 }, { harvestVouchersToday: 2 }]) {
    assert.equal(matchesCard(data, { ...base, ...changes }), false);
  }
});

test("Daily analysis links carry just this day, area and optional lot", () => {
  assert.equal(analysisPath("a", "2026-12-17", "l"), "/analytics?farmingAreaId=a&fromDate=2026-12-17&toDate=2026-12-17&lot=l");
  assert.equal(analysisPath(null, "2026-12-17"), "/analytics?farmingAreaId=all&fromDate=2026-12-17&toDate=2026-12-17");
});
