import test from "node:test";
import assert from "node:assert/strict";
import { cardIcons } from "../src/components/dashboard/stats/dashboardCards.js";
import { cardFromPath, cardPath, dashboardPath, isDaily, listParams, readFilters, validCardPage, visiblePages }
  from "../src/components/dashboard/details/navigation.js";

test("all eight destinations are scoped, alerts reuse open incidents and invalid cards fail closed", () => {
  for (const card of Object.keys(cardIcons)) {
    const link = new URL(cardPath(card, "A"), "http://localhost");
    assert.equal(link.searchParams.get("farmingAreaId"), "A");
    if (card === "alerts") assert.equal(link.pathname, "/alerts");
    else assert.equal(cardFromPath(link.pathname), card);
  }
  assert.equal(cardPath("boxes", null), "/dashboard/cards/boxes?farmingAreaId=all");
  assert.equal(cardPath("boxes", "A", "R"), "/dashboard/cards/boxes?farmingAreaId=A&rowId=R");
  assert.equal(cardFromPath("/dashboard/cards/constructor"), null);
  assert.equal(cardPath("unknown", null), "/dashboard");
  assert.deepEqual(Object.keys(cardIcons).filter(isDaily), ["stocking","molting","harvest","mortality"]);
});

test("return to the dashboard keeps KPI filters in scope and never forwards list or redirect parameters", () => {
  const params = "?farmingAreaId=A&range=7d&periodType=week&period=2026-W51&lot=L&search=abc&page=4&returnUrl=external";
  assert.equal(dashboardPath("A", params), "/dashboard?farmingAreaId=A&range=7d&periodType=week&period=2026-W51&lot=L");
  assert.equal(dashboardPath("B", params), "/dashboard?farmingAreaId=B&range=7d&periodType=week&period=2026-W51");
});

test("filters survive refresh, changing them resets paging and ignores unrelated states", () => {
  const filters = readFilters("boxes", new URLSearchParams("rowId=R&state=occupied&sort=desc&page=3&pageSize=10&search=Box"));
  const next = listParams("A", filters, { state: "available" });
  assert.equal(next.get("farmingAreaId"), "A");
  assert.deepEqual(readFilters("boxes", next), { ...filters, page: 1, state: "available" });
  assert.equal(readFilters("crabs", next).state, "");
  assert.equal(readFilters("harvest", next).rowId, "");
  assert.equal(readFilters("devices", new URLSearchParams("pageSize=500&page=-3")).pageSize, 25);
  assert.equal(readFilters("boxes", new URLSearchParams("page=2.5")).page, 1);
  assert.deepEqual(visiblePages(1, 7), [1, 2, 3, "after", 7]);
  assert.deepEqual(visiblePages(1, 1), [1]);
  assert.deepEqual(visiblePages(6, 7), [1, "before", 4, 5, 6, 7]);
});

test("reject rows and options outside scope, wrong totals, stale states and duplicate boxes", () => {
  const areaId = crypto.randomUUID(), rowId = crypto.randomUUID();
  const filters = readFilters("boxes", new URLSearchParams({ state: "available", rowId }));
  const item = { id: crypto.randomUUID(), areaId, rowId, code: "X", state: "available" };
  const data = { farmingAreaId: areaId, asOfUtc: new Date().toISOString(), stateCounts: { available: 1, unavailable: 3 },
    rowOptions: [{ id: rowId, areaId }], pageSize: 25, page: 1, totalCount: 1, hasMore: false, items: [item] };
  const accepts = changes => validCardPage({ ...data, ...changes }, "boxes", filters, areaId, [{ id: areaId }]);
  assert.equal(accepts({}), true);
  for (const changes of [{ page: 2 }, { hasMore: true }, { totalCount: 4 }, { stateCounts: null },
    { farmingAreaId: null }, { rowOptions: [{ id: rowId, areaId: "outside" }] }, { items: [item, item] },
    { items: [{ ...item, areaId: "outside" }] }, { items: [{ ...item, state: "occupied" }] }])
    assert.equal(accepts(changes), false);
});
