// 2026-12-01 13:55 (+07): SHA-256 tính trên trình duyệt phải khớp với thư viện chuẩn.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import test from "node:test";
import { fileSha256 } from "../src/utils/sha256.js";

test("fileSha256 matches the standard digest across block and chunk boundaries", async () => {
  for (const size of [0, 1, 55, 56, 63, 64, 65, 119, 128, 1000, 70000]) {
    const bytes = randomBytes(size);
    const expected = createHash("sha256").update(bytes).digest("hex");
    assert.equal(await fileSha256(new Blob([bytes]), 97), expected, "size " + size);
    assert.equal(await fileSha256(new Blob([bytes])), expected, "size " + size);
  }
});
