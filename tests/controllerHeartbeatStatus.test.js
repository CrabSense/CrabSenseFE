import test from "node:test";
import assert from "node:assert/strict";
import { mapDeviceRows } from "../src/pages/system/devices/rows.js";

const now = Date.parse("2026-12-16T03:32:01Z");
const controller = { id: "rail", deviceCode: "RailCam-8546", deviceType: "esp32-rail", status: "Online" };
const status = (age, properties = {}) => mapDeviceRows([{
  ...controller,
  lastSeenAt: age === null ? null : new Date(now - age * 1_000).toISOString(),
  ...properties,
}], [], now)[0].statusKey;

test("an Online Controller record expires using the same heartbeat thresholds as Kiosk enrollment", () => {
  assert.equal(status(30), "online");
  assert.equal(status(31), "warning");
  assert.equal(status(90), "warning");
  assert.equal(status(91), "offline");
  assert.equal(status(null), "offline");
});

test("fresh heartbeat does not override maintenance or a recorded offline state", () => {
  assert.equal(status(1, { status: "Maintenance" }), "maintenance");
  assert.equal(status(1, { status: "Offline" }), "offline");
});
