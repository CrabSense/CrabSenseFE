// 2026-12-02 21:46 (+07): kiểm tra cách tính bước hướng dẫn nối controller khung ray.
import assert from "node:assert/strict";
import test from "node:test";
import { guideSteps, isRailController, kioskCommand } from "../src/pages/system/controllerGuide.js";

const done = steps => Object.fromEntries(steps.map(step => [step.key, step.done]));

test("kioskCommand fills the Kiosk port and keeps a placeholder without an IP", () => {
  assert.equal(kioskCommand("192.168.1.10"), "kiosk http://192.168.1.10:8090");
  assert.equal(kioskCommand("  "), "kiosk http://<IP máy chạy Kiosk>:8090");
});

test("only RailCam codes count as rail controllers", () => {
  assert.equal(isRailController("RailCam-8546"), true);
  assert.equal(isRailController("railcam-0001"), true);
  assert.equal(isRailController("ESP32-RAS-1"), false);
  assert.equal(isRailController(null), false);
});

test("nothing is done in an empty area", () => {
  assert.deepEqual(done(guideSteps([], [])), { kiosk: false, run: false, serial: false, approve: false, register: false });
});

test("a revoked Kiosk does not count", () => {
  assert.equal(done(guideSteps([{ status: "Revoked", lanIp: "10.0.0.2" }], [])).kiosk, false);
});

test("steps follow the Kiosk and the controller list", () => {
  const kiosks = [{ status: "Online", lanIp: "10.0.0.2" }];
  const waiting = guideSteps(kiosks, [{ deviceCode: "RailCam-8546", edgeState: "Pending" }]);
  assert.deepEqual(done(waiting), { kiosk: true, run: true, serial: true, approve: false, register: false });
  assert.match(waiting.find(step => step.key === "approve").hint, /RailCam-8546/);
  const ready = guideSteps(kiosks, [{ deviceCode: "RailCam-8546", edgeState: "Approved" }]);
  assert.equal(done(ready).approve, true);
});

test("other controllers do not complete the rail steps", () => {
  const steps = guideSteps([{ status: "Online" }], [{ deviceCode: "ESP32-RAS-1", edgeState: "Approved" }]);
  assert.equal(done(steps).serial, false);
  assert.equal(done(steps).approve, false);
});
