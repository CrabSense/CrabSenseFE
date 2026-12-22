import assert from "node:assert/strict";
import test from "node:test";
import { filterAdministrativeUnits, addressKeys, addressOptions, addressValidationError, changeAreaField } from "../src/lib/areaAddress.js";

const form = {
  regionCode: "NORTH", subRegionCode: "RED_RIVER_DELTA",
  provinceCode: "01", communeCode: "00004", address: "12 đường A",
};

test("changing a parent clears only lower address codes, leaving the typed address intact", () => {
  assert.deepEqual(changeAreaField(form, "regionCode", "SOUTH"), {
    ...form, regionCode: "SOUTH", subRegionCode: "", provinceCode: "", communeCode: "",
  });
  assert.deepEqual(changeAreaField(form, "subRegionCode", ""), {
    ...form, subRegionCode: "", provinceCode: "", communeCode: "",
  });
  assert.deepEqual(changeAreaField(form, "provinceCode", "31"), {
    ...form, provinceCode: "31", communeCode: "",
  });
  assert.deepEqual(changeAreaField(form, "address", "Ấp 2"), { ...form, address: "Ấp 2" });
  assert.deepEqual(changeAreaField(form, "provinceCode", "01"), form);
});

test("editing finds options by the full parent chain and preserves leading zeros", () => {
  const provinces = [
    { code: "01", communes: [{ code: "00004", name: "Phường Ba Đình" }] },
    { code: "31", communes: [] },
  ];
  const regions = [{ code: "NORTH", sub_regions: [{ code: "RED_RIVER_DELTA", provinces }] }];
  const options = addressOptions(regions, form);
  assert.deepEqual(options.provinceCode, provinces);
  assert.equal(options.communeCode[0].code, form.communeCode);
  assert.deepEqual(addressOptions(regions, { ...form, regionCode: "SOUTH" }).communeCode, []);
  assert.deepEqual(addressOptions([], form).subRegionCode, []);
});

test("creating and editing require all four selections and a nonblank detailed address", () => {
  assert.equal(addressValidationError(form), null);
  assert.equal(addressValidationError({ address: "Địa chỉ cũ" }), "farmAreas.incompleteAddress");
  for (const value of [undefined, null, "", "   ", "\t\u00a0"]) {
    for (const key of addressKeys) {
      assert.equal(addressValidationError({ ...form, [key]: value }), "farmAreas.incompleteAddress");
    }
    assert.equal(addressValidationError({ ...form, address: value }), "farmAreas.detailRequired");
  }
});

test("address search matches accents, đ, codes and abbreviations without losing leading zeros", () => {
  const units = [
    { code: "00004", name: "Phường Ba Đình" },
    { code: "00011", name: "Phường Yên Hòa" },
    { code: "79", name: "Thành phố Hồ Chí Minh" },
  ];
  for (const input of ["BA DINH", "  Đình ", "00004"]) {
    assert.deepEqual(filterAdministrativeUnits(units, input), [units[0]]);
  }
  assert.deepEqual(filterAdministrativeUnits(units, "yen ho"), [units[1]]);
  assert.deepEqual(filterAdministrativeUnits(units, "TP.HCM"), [units[2]]);
  assert.deepEqual(filterAdministrativeUnits(units, "không có"), []);
  assert.deepEqual(filterAdministrativeUnits(units, "  "), units);
});
