import test from "node:test";
import assert from "node:assert/strict";
import {
  canMonitor, elapsed, groupSubtitle, guidance, incidentPath, incidentTime, mayReceive, returnPath, sourceName,
} from "../src/components/dashboard/alerts/alertFlow.js";
import { cardFormat } from "../src/components/dashboard/stats/dashboardCards.js";
import { alertRoute } from "../src/components/notifications/notificationModel.js";

const vi = text => text;
const admin = "FarmAdministrator";
function incident() {
  return { id: crypto.randomUUID(), farmingAreaId: crypto.randomUUID(), status: "Active",
    canAcknowledge: true, incidentType: "device_disconnect",
    source: { sourceKind: "waterbench", sourceId: crypto.randomUUID(), boardRole: "Slave", navigationTarget: "monitoring" } };
}

test("Only explicit, verified Farm Admin acceptance is enabled", () => {
  const alert = incident();
  assert.ok(mayReceive(admin, alert));
  assert.ok(!mayReceive("FarmStaff", alert));
  for (const change of [{ status: "Acknowledged" }, { status: "InProgress" }, { canAcknowledge: undefined },
    { source: null }, { requiresSourceVerification: true }, { incidentType: "crab_molting" },
    { source: { ...alert.source, acknowledgeBlockedReason: "verify_source" } }]) {
    assert.ok(!mayReceive(admin, { ...alert, ...change }));
  }
});

test("Group captions use totals beyond the preview and differentiate missing and unverified sources", () => {
  const group = { count: 14, kind: "waterbench", acknowledgedCount: 12, acknowledgeableCount: 2,
    upstreamOfflineCount: 14, items: [incident()] };
  assert.equal(groupSubtitle(group, vi), "2 có thể tiếp nhận · 12 đã tiếp nhận · Kiosk mất kết nối");
  const item = incident();
  item.source = { sourceKind: "verify", verificationReason: "source_not_found" };
  const verify = { kind: "verify", count: 1, items: [item] };
  assert.equal(groupSubtitle(verify, vi), "Không tìm thấy thiết bị");
  item.source.verificationReason = "source_unverified";
  assert.equal(groupSubtitle(verify, vi), "Cần kiểm tra nguồn trong khu nuôi");
});

test("Duplicate Slave options are distinct. Only explicit upstream loss points to the Kiosk", () => {
  const items = [incident(), incident()];
  assert.notEqual(sourceName(items[0], items, vi), sourceName(items[1], items, vi));
  const source = items[0].source;
  assert.ok(!guidance(source, vi).warning);
  source.sourceReasonCode = "upstream_kiosk_offline";
  assert.equal(guidance(source, vi).warning[0], "Kiosk đang mất kết nối");
  source.sourceReasonCode = "waterbench_peer_offline";
  assert.ok(guidance(source, vi).warning[1].includes("Master"));
});

test("The drawer and bell link to an exact area. Unknown devices have no monitoring link", () => {
  const alert = incident();
  const bell = { canNavigate: true, alertId: alert.id, targetAreaId: alert.farmingAreaId };
  const url = path => new URL(path, "https://example.test");
  const monitor = url(incidentPath(alert, true));
  assert.equal(monitor.pathname, "/monitoring");
  assert.equal(monitor.searchParams.get("alertId"), alert.id);
  assert.equal(monitor.searchParams.get("farmingAreaId"), alert.farmingAreaId);
  assert.equal(url(alertRoute(bell, null, true)).searchParams.get("farmingAreaId"), alert.farmingAreaId);
  assert.equal(alertRoute(bell, "another"), null);
  alert.source.sourceKind = "verify";
  assert.equal(canMonitor(alert), false);
  assert.equal(url(incidentPath(alert, true)).pathname, "/alerts");
  assert.equal(returnPath(alert.farmingAreaId, "?farmingAreaId=all&range=7d&alertId=x"), "/dashboard?farmingAreaId=all&range=7d");
});

test("Vietnam times, missing signal and elapsed open time use the original start", () => {
  const date = cardFormat("vi").date;
  const start = "2026-12-24T18:00:00Z";
  assert.equal(incidentTime(null, date), "—");
  assert.equal(incidentTime(start, date), "01:00 · 25/12/2026");
  assert.equal(elapsed(start, "2026-12-26T19:05:00Z", vi), "2 ngày 1 giờ 5 phút");
  assert.equal(elapsed(start, "2026-12-22T19:05:00Z", vi), "—");
});
