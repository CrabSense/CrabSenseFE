import test from "node:test";
import assert from "node:assert/strict";
import { validInventoryDetail, matchesOverview, isFiltered, emptyFilters } from "../src/components/dashboard/inventory/inventory.js";
import { listParams, readFilters } from "../src/components/dashboard/details/navigation.js";
import { normalizeOverview } from "../src/utils/dashboardDataState.js";

test("inventory filters retain row and lot on return without applying crab-only filters to boxes", () => {
  const filters = { ...emptyFilters, page: 2, pageSize: 10, rowId: "row", crabLotId: "lot", condition: "Normal", search: "box" };
  const params = listParams("area", filters, { page: filters.page });
  const result = readFilters("crabs", params);
  for (const key of ["page", "pageSize", "rowId", "crabLotId", "condition", "search"]) assert.equal(result[key], filters[key]);
  assert.equal(readFilters("boxes", params).crabLotId, undefined);
  assert.equal(readFilters("boxes", params).condition, undefined);
  assert.equal(isFiltered(result), true);
  assert.equal(isFiltered(emptyFilters), false);
});

test("drawer validates identity and scope and permits exactly one crab per box", () => {
  const date = new Date().toISOString();
  const currentCrab = { id: "c", code: "C", molted: false, stockedAt: date };
  const item = { id: "b", boxId: "b", boxCapacity: 1, code: "B", areaId: "a", rowId: "row", state: "occupied", currentCrab };
  const check = changes => validInventoryDetail({ item: { ...item, ...changes }, history: [], asOfUtc: date },
    { card: "boxes", id: "b" }, null, [{ id: "a" }]);
  assert.ok(check({}));
  for (const change of [{ id: "other" }, { areaId: "other" }, { boxCapacity: 2 }, { state: "available" },
    { currentCrab: [currentCrab, currentCrab] }]) assert.ok(!check(change));
  assert.ok(check({ currentCrab: null, reviewReason: "duplicate" }));
  const crab = { ...item, id: "c", code: "C", state: "unmolted", boxCode: "B" };
  const valid = data => validInventoryDetail(data, { card: "crabs", id: "c" }, "a", [{ id: "a" }]);
  const data = { item: crab, farmingAreaId: "a", history: [], asOfUtc: date };
  assert.ok(valid(data));
  assert.ok(!valid({ ...data, history: [{ crabCode: "Other", boxCode: "B", startTime: date }] }));
  assert.ok(!valid({ ...data, farmingAreaId: null }));
});

test("available plus occupied plus unavailable must match capacity, including zero or no data", () => {
  const overview = { totalBoxes: 10, occupiedBoxes: 4, availableBoxes: 5, livingCrabs: 4, moltedCrabs: 0, unmoltedCrabs: 4 };
  assert.equal(normalizeOverview(overview).unavailableBoxes, 1);
  assert.equal(normalizeOverview({ ...overview, unavailableBoxes: 0 }).unavailableBoxes, null);
  assert.equal(normalizeOverview({ ...overview, availableBoxes: 6 }).unavailableBoxes, 0);
  assert.ok(matchesOverview({ totalCount: 10, stateCounts: { occupied: 4, available: 5, unavailable: 1 } }, "boxes", overview));
  assert.ok(!matchesOverview({ totalCount: 4, stateCounts: { molted: 1 } }, "crabs", overview));
});
