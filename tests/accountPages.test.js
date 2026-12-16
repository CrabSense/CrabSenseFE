import test from "node:test";
import assert from "node:assert/strict";
import { accountPage } from "../src/utils/accountPages.js";
import { validPhone } from "../src/utils/phone.js";
test("page bounds after filtering, empty and last page", () => {
  const rows = Array.from({length: 21}, (_,i) => i+1);
  assert.deepEqual(accountPage(rows, 3, 10).rows, [21]);
  assert.deepEqual(accountPage(rows.slice(0,2), 3, 10).rows, [1,2]);
  assert.equal(accountPage([], 5, 10).first, 0);
  assert.equal(accountPage(rows, 1, 20).pages, 2);
});
test("valid local and international phone formats", () => {
  for(const v of ["", "0912 345 678", "+84 912.345.678", "+1 202-555-0110"]) assert.ok(validPhone(v));
  for(const v of ["1234", "++84222222222", "+840912345678", "0999ab8888"]) assert.ok(!validPhone(v));
});
