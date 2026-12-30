import test from "node:test";
import assert from "node:assert/strict";
import { validAreaPage, validAreaDetail, levelLabel, deviceLabel, rowState, PREVIEW_SIZE } from "../src/components/dashboard/area-status/areaStatus.js";

function entry(fields = {}) {
  return {
    areaId: "a", areaCode: "A", status: "Active", isActive: true, rowCount: 1,
    totalBoxes: 2, occupiedBoxes: 0, availableBoxes: 1, maintenanceBoxes: 1, otherUnavailableBoxes: 0,
    occupancyRate: 0, livingCrabs: 0, moltedCrabs: 0, unmoltedCrabs: 0, pendingMoltingReviews: 0, urgentMoltingReviews: 0,
    openAlerts: 1, criticalAlerts: 1, unverifiedSourceAlerts: 0, totalDevices: 1, onlineDevices: 0,
    offlineDevices: 1, maintenanceDevices: 0, unknownDevices: 0, errorDevices: 0, ...fields,
  };
}

test("area drawer verifies scope, counts and drill-down identifiers", () => {
  const item = entry({ rowId: "r", rowCode: "R", attentionLevel: "critical", attentionReasons: ["critical"],
    acknowledgedAlerts: 1, inProgressAlerts: 0, acknowledgeableAlerts: 0, rowsWithoutBoxes: 0, operationalOpenAlerts: 1 });
  const box = { id: "b", code: "box", areaId: "a", rowId: "r", reasonCode: "maintenance" };
  const detail = { item, farmingAreaId: "a", areaOnlyDevices: 3, areaOnlyOpenAlerts: 2,
    assignedManagers: [], asOfUtc: new Date().toISOString(), maintenanceBoxPreview: [box],
    deviceIssues: [], alertPreview: [{ ...box, kind: "device", status: "Acknowledged" }] };
  assert.ok(validAreaDetail(detail, "a", "r"));
  assert.ok(!validAreaDetail(detail, "a", null));
  assert.ok(!validAreaDetail(detail, "b", "r"));
  assert.ok(!validAreaDetail({ ...detail, maintenanceBoxPreview: [{ ...box, rowId: "other" }] }, "a", "r"));
  assert.ok(!validAreaDetail({ ...detail, item: { ...item, acknowledgeableAlerts: 1 } }, "a", "r"));
  assert.ok(!validAreaDetail({ ...detail, item: { ...item, operationalOpenAlerts: 2 } }, "a", "r"));
  assert.ok(!validAreaDetail({ ...detail, alertPreview: [{ ...box, kind: "molting", status: "Active" }] }, "a", "r"));
});

test("an active area can be critical and no devices is not a healthy signal", () => {
  const vi = label => label;
  assert.equal(levelLabel(entry({ attentionLevel: "critical" }), vi), "Nghiêm trọng");
  assert.equal(levelLabel(entry({ attentionLevel: "unknown", totalDevices: 0 }), vi), "Chưa có IoT");
  assert.equal(levelLabel(entry({ attentionLevel: "unknown", totalDevices: 1 }), vi), "Chưa đủ dữ liệu");
});

function page(item) {
  return {
    page: 1, pageSize: PREVIEW_SIZE, totalCount: 1, activeAreas: 1, areasWithAlerts: 1,
    availableBoxes: 1, maintenanceBoxes: 1, rowsWithBoxes: 1, areaOnlyOpenAlerts: 1,
    areaOnlyOfflineDevices: 1, areaOnlyDevices: 1,
    areaOnlyMaintenanceDevices: 0, areaOnlyErrorDevices: 0, areaOnlyUnknownDevices: 0, asOfUtc: new Date().toISOString(), items: [item],
  };
}

test("keeps the area and row scopes separate, including on a late response", () => {
  const all = page(entry());
  const rows = { ...page(entry({ rowId: "r", rowCode: "R" })), selectedArea: entry() };
  assert.ok(validAreaPage(all, null, 1, PREVIEW_SIZE));
  assert.ok(validAreaPage(rows, "a", 1, PREVIEW_SIZE));
  assert.ok(!validAreaPage(rows, "b", 1, PREVIEW_SIZE));
  assert.ok(!validAreaPage(rows, null, 1, PREVIEW_SIZE));
  assert.ok(!validAreaPage(all, "a", 1, PREVIEW_SIZE));
  rows.items[0].areaId = "b";
  assert.ok(!validAreaPage(rows, "a", 1, PREVIEW_SIZE));
});

test("rejects incorrect box splits, device totals and missing counts instead of rendering zero", () => {
  for (const fields of [{ availableBoxes: 2 }, { maintenanceBoxes: null }, { onlineDevices: 1 },
    { urgentMoltingReviews: 1 }, { livingCrabs: -1 }, { criticalAlerts: 2 }]) {
    assert.ok(!validAreaPage(page(entry(fields)), null, 1, PREVIEW_SIZE));
  }
});

test("checks full-scope totals against the requested page, permits an empty final page after deletion", () => {
  const data = { ...page(entry()), totalCount: PREVIEW_SIZE + 1, page: 2 };
  assert.ok(validAreaPage(data, null, 2, PREVIEW_SIZE));
  assert.ok(!validAreaPage(data, null, 1, PREVIEW_SIZE));
  assert.ok(!validAreaPage({ ...data, items: [] }, null, 2, PREVIEW_SIZE));
  assert.ok(validAreaPage({ ...data, totalCount: PREVIEW_SIZE, items: [] }, null, 2, PREVIEW_SIZE));
});

test("distinguishes disconnected equipment, unconfigured rows, maintenance and unavailable boxes", () => {
  assert.equal(deviceLabel(entry(), String), "0/1");
  assert.equal(deviceLabel(entry({ totalDevices: 0 }), String), "—");
  assert.equal(rowState(entry()), "maintenance");
  assert.equal(rowState(entry({ totalBoxes: 0, maintenanceBoxes: 0 })), "empty");
  assert.equal(rowState(entry({ isActive: false })), "inactive");
  assert.equal(rowState(entry({ maintenanceBoxes: 0, availableBoxes: 0 })), "unavailable");
  assert.equal(rowState(entry({ maintenanceBoxes: 0, availableBoxes: 2 })), "ready");
});
