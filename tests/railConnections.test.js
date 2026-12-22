import test from "node:test";
import assert from "node:assert/strict";
import { kioskPayload, linkLabel, visibleConnections } from "../src/components/rails/connectionModel.js";
import { railStatusNotes } from "../src/components/rails/railModel.js";

test("pending setup does not report a lost connection", () => {
  for (const state of ["NoBoard", "Pending", "Unlinked", "Waiting", "Unprovisioned"]) {
    const notes = railStatusNotes({ online: false, connection: { state } });
    assert.equal(notes.some(note => note.key === "offline"), false);
  }
  assert.equal(railStatusNotes({ online: false, connection: { state: "KioskOffline" } })[0].key, "offline");
});

test("each hardware rail uses its own heartbeat even on a shared Kiosk", () => {
  const hardware = id => ({ id, operationMode: "Hardware" });
  const rows = [hardware("A"), { id: "B", operationMode: "Simulation" }, hardware("C")];
  const known = [{ railId: "C", kioskId: "one", state: "Waiting" },
    { railId: "A", kioskId: "one", state: "Online" }, { railId: "D", state: "Online" }];
  assert.deepEqual(visibleConnections(rows, known).map(x => linkLabel(x.link.state).label),
    ["Trực tuyến", "Chờ tín hiệu"]);
  assert.equal(visibleConnections(rows, null)[0].link, undefined);
  for (const state of ["Delayed", "KioskOffline", "KioskDelayed", "KioskUnavailable", "Mismatch",
    "Pending", "Unlinked", "NoBoard", "Offline", "Maintenance", "Unknown", undefined]) {
    assert.notEqual(linkLabel(state).tone, "ok");
  }
});

test("connecting passes the expected link and never overwrites an existing MAC", () => {
  const link = { controllerDeviceId: "A", kioskId: "K1", needsMac: false };
  assert.deepEqual(kioskPayload(link, "K1", "different"),
    { controllerDeviceId: "A", kioskId: "K1", expectedKioskId: "K1" });
  const empty = { controllerDeviceId: "B", needsMac: true };
  assert.equal(kioskPayload(empty, "K2", "").expectedKioskId, null);
  assert.equal(kioskPayload(empty, "K2", " 10:11:22:33:44:55 ").boardMac, "10:11:22:33:44:55");
});
