import test from "node:test";
import assert from "node:assert/strict";
import { emptyRailFilters, filterRails } from "../src/pages/system/rails/railListFilters.js";

const rails = [
  { code: "RAY-A", farmingAreaId: "a", controllerCode: "RailCam-8546", controllerDeviceId: "board-1", kioskId: "one", enabled: false, online: false },
  { code: "RAY-B", farmingAreaId: "a", controllerCode: "RailCam-1234", controllerDeviceId: "board-2", kioskId: "two", enabled: true, online: true },
  { code: "RAY-C", farmingAreaId: "b", enabled: false, online: false },
];
const kiosks = new Map([
  ["one", { code: "KIOSK-011", name: "Kiosk phía đông" }],
  ["two", { code: "KIOSK-012" }],
]);
const matchingCodes = filters => filterRails(rails, { ...emptyRailFilters, ...filters }, kiosks).map(rail => rail.code);

test("rail filters combine and keep locked frames visible by default", () => {
  assert.deepEqual(matchingCodes({}), ["RAY-A", "RAY-B", "RAY-C"]);
  assert.deepEqual(matchingCodes({
    area: "a", controller: "RailCam-8546", kiosk: "one", usage: "locked", connection: "offline",
  }), ["RAY-A"]);
  assert.deepEqual(matchingCodes({ area: "a", kiosk: "two", connection: "offline" }), []);
});

test("rail filters find unassigned hardware, Kiosk names and Kiosk codes", () => {
  assert.deepEqual(matchingCodes({ controller: "<unassigned>", kiosk: "unassigned" }), ["RAY-C"]);
  assert.deepEqual(matchingCodes({ kiosk: "assigned" }), ["RAY-A", "RAY-B"]);
  assert.deepEqual(matchingCodes({ search: "KIOSK-012" }), ["RAY-B"]);
  assert.deepEqual(matchingCodes({ search: "phía đông" }), ["RAY-A"]);
});
