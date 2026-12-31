import assert from "node:assert/strict";
import test from "node:test";
import { activityKey, activityLinks, activityText, appendActivities, categories, validateActivityDetail } from "../src/components/dashboard/activities/activities.js";
import { cardFormat } from "../src/components/dashboard/stats/dashboardCards.js";

const vi = { ...cardFormat("vi"), tr: label => label };
const event = (id, category, extra = {}) => ({
  id, category, occurredAt: "2026-01-31T17:01:02.333Z", areaCodes: ["A"], boxCodes: [], ...extra,
});

test("Six filters plus all, grouped and timestamped by Vietnam calendar", () => {
  assert.deepEqual(Object.keys(categories), ["all", "stocking", "care", "molting", "mortality", "harvest", "devices"]);
  const entry = activityText(event("1", "harvest", { voucherCode: "V", crabCount: 3, weightKg: .421 }), vi);
  assert.equal(entry.day, "01/02/2026");
  assert.equal(entry.time, "00:01:02");
  assert.equal(entry.summary, "A  •  Phiếu V  •  3 con  •  0,421 kg");
  assert.equal(entry.title, "Hoàn tất thu hoạch");
  assert.doesNotMatch(activityText(event("2", "harvest"), vi).summary, /kg|con/);
});

test("Area and category must match, invalid data cannot be mistaken for an empty result", () => {
  const empty = { farmingAreaId: "A", category: "care", items: [] };
  assert.deepEqual(appendActivities(null, empty, "A", "care").items, []);
  assert.throws(() => appendActivities(null, empty, "B", "care"));
  assert.throws(() => appendActivities(null, empty, "A", "all"));
  for (const row of [event("1", "devices"), event("2", "care", { occurredAt: "?" }), event("3", "care", { areaCodes: [] })])
    assert.throws(() => appendActivities(null, { ...empty, items: [row] }, "A", "care"));
});

test("Load more deduplicates by source and ID, keeps previous rows and stops at end", () => {
  const care = event("1", "care", { careType: "feeding", boxCodes: ["1", "2", "3"] });
  const device = event("1", "devices", { connectionStatus: "Offline", deviceCode: "D" });
  const first = { category: "all", items: [care], nextCursor: "a" };
  assert.throws(() => appendActivities(first, first, null, "all"));
  const next = appendActivities(first, { category: "all", items: [care, device] }, null, "all");
  assert.equal(first.items.length, 1);
  assert.equal(next.items.length, 2);
  assert.equal(next.nextCursor, undefined);
  assert.equal(activityText(care, vi).summary, "A  •  3 hộp");
  assert.equal(activityText(device, vi).title, "Thiết bị mất kết nối");
});

test("Mismatched filters, area or scope cannot be appended", () => {
  const page = { farmingAreaId: "A", category: "all", range: "7d", search: "crab", scopeVersion: "a", items: [] };
  const read = (next, previous) => appendActivities(previous, { ...page, ...next }, "A", "all", "7d", "crab");
  assert.deepEqual(read({}).items, []);
  assert.throws(() => read({ range: "all" }));
  assert.throws(() => read({ search: "" }));
  assert.throws(() => read({ scopeVersion: "b" }, page));
  assert.throws(() => read({ items: [event("1", "care", { areaId: "B" })] }));
  assert.notEqual(activityKey(event("1", "care")), activityKey(event("1", "molting")));
});

test("Device history distinguishes similar boards, requires a real transition and links to the event area", () => {
  const device = event("1", "devices", { deviceId: "d", deviceCode: "waterbench-slave-12345678abcd",
    previousStatus: "Online", connectionStatus: "Offline", areaId: "A" });
  assert.equal(activityText(device, vi).summary, "WaterBench Slave · ABCD · A");
  const detail = { activity: device, scopeVersion: "all:a", asOfUtc: device.occurredAt,
    relatedAlertIds: ["alert-1"], harvestItems: [], navigationTarget: "devices" };
  assert.equal(validateActivityDetail(detail, null, device), detail);
  for (const change of [{ id: "other" }, { category: "care" }, { areaId: "B" }, { previousStatus: "Offline" }])
    assert.throws(() => validateActivityDetail({ ...detail, activity: { ...device, ...change } }, null, device));
  assert.throws(() => validateActivityDetail(detail, "A", device));
  assert.throws(() => validateActivityDetail({ ...detail, relatedAlertIds: null }, null, device));
  const links = activityLinks(detail);
  assert.equal(links.monitoring, "/monitoring?farmingAreaId=A&from=dashboard");
  assert.equal(links.device, "/dashboard/cards/devices?farmingAreaId=A&search=" + device.deviceCode);
  assert.deepEqual(links.alerts, ["/alerts?farmingAreaId=A&from=dashboard&alertId=alert-1"]);
  assert.deepEqual(activityLinks({ ...detail, navigationTarget: null }), {});
});

test("Historical events navigate to their verified boxes, never today's production card", () => {
  const data = { navigationTarget: "boxes", harvestItems: [], activity: event("1", "mortality", { areaId: "A", boxId: "b" }) };
  assert.equal(activityLinks(data).boxes, "/dashboard/cards/boxes?farmingAreaId=A&itemId=b");
  const voucher = { ...data, activity: event("2", "harvest", { areaId: "A" }), harvestItems: [{ boxId: "c" }] };
  assert.equal(activityLinks(voucher).lines[0], "/dashboard/cards/boxes?farmingAreaId=A&itemId=c");
  assert.deepEqual(activityLinks({ ...data, activity: event("1", "care") }), {});
});
