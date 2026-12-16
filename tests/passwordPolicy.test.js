import test from "node:test";
import assert from "node:assert/strict";
import { validNewPassword } from "../src/utils/passwordPolicy.js";

test("new passwords require eight characters after trimming", () => {
  assert.equal(validNewPassword(" 1234567 "), false);
  assert.equal(validNewPassword(" 12345678 "), true);
  assert.equal(validNewPassword(null), false);
});

test("the 72-byte BCrypt limit includes whitespace and multibyte characters", () => {
  const limit = "界".repeat(24);
  assert.equal(validNewPassword(limit), true);
  assert.equal(validNewPassword(limit + " "), false);
  assert.equal(validNewPassword("A".repeat(73)), false);
});
