import test from "node:test";
import assert from "node:assert/strict";
import { analysisPath, chartDates, dateLabel, dateTicks, ranges, selectedPeriod, matchesPoint,
  validProductionDetails, validTrends, valueTicks } from "../src/components/dashboard/production/productionTrends.js";
import { cardFormat } from "../src/components/dashboard/stats/dashboardCards.js";

function report(range) {
  const monthly = range === "12m";
  const totals = { harvestedCount: 0, moltedCount: 0, deathCount: 0, harvestWeightKg: 0, missingWeightCount: 0 };
  const points = Array.from({ length: ranges[range] }, (_, i) => ({
    date: new Date(Date.UTC(2024, 1 + (monthly ? i : 0), monthly ? 1 : 23 + i)).toISOString().slice(0, 10),
    ...totals,
  }));
  return { timeZone: "Asia/Ho_Chi_Minh", range, groupBy: monthly ? "month" : "day", points,
    fromDate: points[0].date, toDate: monthly ? "2025-01-17" : points.at(-1).date, summary: totals };
}

test("Accepts continuous Vietnam calendar dates, leap days and the current partial month", () => {
  for (const range of Object.keys(ranges)) {
    const data = report(range);
    assert.equal(validTrends(data, null, range), true);
    assert.equal(validTrends(data, "area", range), false);
    data.farmingAreaId = "area";
    assert.equal(validTrends(data, "area", range), true);
    assert.equal(validTrends(data, null, range), false);
    data.points[2].date = data.points[1].date;
    assert.equal(validTrends(data, "area", range), false);
  }
});

test("Rejects wrong granularity, scope, range, gaps and invalid numbers", () => {
  const data = report("7d");
  assert.equal(validTrends(data, null, "30d"), false);
  for (const change of [{ groupBy: "month" }, { timeZone: "UTC" }, { toDate: "2024-03-01" },
    { points: data.points.slice(1) }, { summary: { ...data.summary, deathCount: -1 } }]) {
    assert.equal(validTrends({ ...data, ...change }, null, "7d"), false);
  }
});

test("Omitted weights stay unknown, while a day with no harvest shows 0", () => {
  const data = report("30d");
  for (const row of [data.points[3], data.summary]) {
    row.harvestedCount = 1;
    row.missingWeightCount = 1;
    delete row.harvestWeightKg;
  }
  assert.equal(validTrends(data, "", "30d"), true);
  const { kg } = cardFormat("vi");
  assert.equal(kg(data.summary.harvestWeightKg), "—");
  assert.equal(kg(data.points[0].harvestWeightKg), "0 kg");
  data.points[3].harvestWeightKg = 0;
  assert.equal(validTrends(data, "", "30d"), false);
});

test("Chart dates retain first and last periods at both widths and never shift with UTC", () => {
  for (const range of Object.keys(ranges)) {
    const { points } = report(range);
    for (const narrow of [true, false]) {
      const ticks = dateTicks(points, narrow);
      assert.equal(ticks.at(0), points[0].date);
      assert.equal(ticks.at(-1), points.at(-1).date);
      assert.ok(ticks.length <= (narrow ? 4 : 7));
    }
  }
  assert.equal(dateLabel("2024-02-29"), "29/02/2024");
  assert.equal(dateLabel("2024-12-01", true), "12/2024");
  assert.equal(dateLabel("2024-02-29", false, true), "29/02");
});

test("Counts only use integral ticks, weights keep decimals and chart labels have space", () => {
  assert.deepEqual(valueTicks(3, false), [0, 1, 2, 3, 4]);
  assert.deepEqual(valueTicks(.421, true), [0, .1, .2, .3, .4, .5]);
  for (const n of [0, 1, 5, 12, 107, 3104]) {
    const ticks = valueTicks(n, false);
    assert.ok(ticks.every(Number.isInteger));
    assert.ok(ticks.at(-1) > n);
  }
});

test("A selected month ends on the last Vietnam day or the current partial day", () => {
  const year = report("12m");
  const leap = selectedPeriod(year, "2024-02-01");
  assert.equal(leap.toDate, "2024-02-29");
  assert.equal(selectedPeriod(year, "2025-01-01").toDate, "2025-01-17");
  assert.equal(selectedPeriod(year, "2025-01-02"), null);
  assert.equal(selectedPeriod(year, null).summary, year.summary);
  assert.equal(analysisPath("A", leap), "/analytics?farmingAreaId=A&fromDate=2024-02-01&toDate=2024-02-29");
  assert.match(analysisPath(null, leap), /farmingAreaId=all/);
  const month = report("30d");
  const day = month.points[16].date;
  assert.equal(selectedPeriod(month, day).toDate, day);
  for (const narrow of [true, false]) assert.ok(chartDates(month.points, narrow, day).includes(day));
});

test("Chart totals must match the sum of the daily buckets", () => {
  const data = report("30d");
  data.points[1].harvestedCount = 2;
  data.points[1].harvestWeightKg = .25;
  assert.equal(validTrends(data, null, "30d"), false);
  Object.assign(data.summary, { harvestedCount: 2, harvestWeightKg: .26, averageWeightGram: 125 });
  assert.equal(validTrends(data, null, "30d"), false);
  data.summary.harvestWeightKg = .25;
  assert.equal(validTrends(data, null, "30d"), true);
  assert.equal(matchesPoint(data.summary, data.points[1]), true);
  assert.equal(matchesPoint(data.summary, data.points[0]), false);
});

test("Details validate scope, paging, search and the half-open farm day before exposing links", () => {
  const period = { fromDate: "2026-01-01", toDate: "2026-01-01" };
  const filter = { range: "30d", date: period.fromDate, search: "", category: "harvest", page: 1, pageSize: 10 };
  const row = { category: "harvest", eventId: "h", areaId: "A", areaCode: "A", crabId: "c", boxId: "b",
    boxCode: "Box", occurredAt: "2025-12-31T17:00:00Z", weightGram: 120 };
  const data = { ...period, filter, scopeVersion: "area:A", farmingAreaId: "A", timeZone: "Asia/Ho_Chi_Minh",
    asOfUtc: "2026-01-02T00:00:00Z", totalCount: 1, hasMore: false, voucherCount: 0, items: [row],
    summary: { harvestedCount: 1, moltedCount: 1, deathCount: 0, harvestWeightKg: .12, missingWeightCount: 0 } };
  const valid = changes => validProductionDetails({ ...data, ...changes }, "A", filter, period);
  assert.ok(valid({}));
  for (const changes of [{ areaId: "B" }, { category: "molting" }, { occurredAt: "2025-12-31T16:59:59Z" },
    { occurredAt: "2026-01-01T17:00:00Z" }, { weightGram: -1 }, { voucher: { code: "V" } }])
    assert.equal(valid({ items: [{ ...row, ...changes }] }), false);
  for (const changes of [{ farmingAreaId: "B" }, { totalCount: 3 }, { items: [] }, { hasMore: true },
    { filter: { ...filter, search: "old" } }, { voucherCount: 2 }]) assert.equal(valid(changes), false);
});
