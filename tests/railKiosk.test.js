// 2026-12-02 23:35 (+07): ô chọn Kiosk trong biểu mẫu khung ray.
import assert from "node:assert/strict";
import test from "node:test";
import { kioskLabel, pickedKiosk, usableKiosks } from "../src/pages/system/rails/railKiosk.js";

const a = { id: "a", code: "KIOSK-007", name: "test ray kios", status: "Online" };
const b = { id: "b", code: "KIOSK-008", name: "", status: "Revoked" };

test("revoked kiosks are not offered", () => {
  assert.deepEqual(usableKiosks([a, b]).map(k => k.id), ["a"]);
  assert.deepEqual(usableKiosks(null), []);
});

test("the label shows the code and the name when there is one", () => {
  assert.equal(kioskLabel(a), "KIOSK-007 · test ray kios");
  assert.equal(kioskLabel({ code: "KIOSK-009" }), "KIOSK-009");
});

test("a single kiosk is picked only when adding a new rail", () => {
  assert.equal(pickedKiosk([a, b], undefined, true), "a");
  assert.equal(pickedKiosk([a, b], undefined, false), "");
  assert.equal(pickedKiosk([a, a], undefined, true), "");
});

test("a valid choice stays and an explicit empty choice is kept", () => {
  assert.equal(pickedKiosk([a], "a", false), "a");
  assert.equal(pickedKiosk([a], "", true), "");
  assert.equal(pickedKiosk([a], "gone", false), "");
});
