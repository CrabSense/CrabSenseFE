import assert from "node:assert/strict";
import test from "node:test";
import { addressKey, areaAddress, areaStatus, hasCoordinates, markerGroups } from "../src/lib/farmMap.js";

const area = {
  id: "a", isActive: true, latitude: 9.177, longitude: 105.09,
  regionCode: "south", subRegionCode: "mekong", provinceCode: "96", communeCode: "c",
  address: "Ấp 1", communeName: "Xã Tân Thành", provinceName: "Tỉnh Cà Mau",
};

test("invalid and missing coordinates never create a marker", () => {
  const invalid = [{}, { latitude: null, longitude: null }, { latitude: 0, longitude: 0 },
    { ...area, latitude: 92 }, { ...area, longitude: -181 }, { ...area, latitude: NaN }];
  assert.ok(invalid.every(item => !hasCoordinates(item)));
  assert.deepEqual(markerGroups(invalid), []);
});

test("co-located areas remain selectable and use MapLibre longitude-first order", () => {
  const areas = [area, { ...area, id: "b" }, { ...area, id: "c", longitude: 105.15 }];
  const groups = markerGroups(areas);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].point, [105.09, 9.177]);
  assert.deepEqual(groups[0].areas.map(item => item.id), ["a", "b"]);
  assert.equal(groups[1].areas[0].id, "c");
});

test("alert takes priority over watch for active areas", () => {
  const watch = { ...area, watchBoxCount: 1 };
  const alert = { ...watch, alertBoxCount: 2 };
  assert.deepEqual([area, watch, alert, { ...alert, isActive: false }].map(areaStatus),
    ["normal", "watch", "alert", "closed"]);
});

test("the geocode lookup depends on the full address, not the name or size", () => {
  assert.equal(areaAddress(area), "Ấp 1, Xã Tân Thành, Tỉnh Cà Mau");
  assert.equal(addressKey(area), addressKey({ ...area, address: " Ấp 1 ", name: "A", widthMeters: 4 }));
  for (const field of ["regionCode", "subRegionCode", "provinceCode", "communeCode", "address"]) {
    assert.notEqual(addressKey(area), addressKey({ ...area, [field]: "other" }));
  }
});
