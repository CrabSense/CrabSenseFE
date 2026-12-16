import test from "node:test";
import assert from "node:assert/strict";
import { normalizeFC, traceField } from "../src/pages/publicTrace.js";

test("individual FC label only", () => {
  assert.equal(normalizeFC(" fc-abc123 "), "FC-ABC123");
  for (const raw of ["FL-123", "FC-", "FC-../", "FC-" + "1".repeat(98), null])
    assert.equal(normalizeFC(raw), "");
});
test("Vietnam dates and measurement units", () => {
  assert.equal(traceField("harvestDate", "2026-12-01T18:00:00Z"), "02/12/2026");
  assert.equal(traceField("expiryDate", "2026-12-01"), "01/12/2026");
  assert.equal(traceField("weightGram", 123.5), "123,5 g");
  assert.equal(traceField("frozenDate", "invalid"), "—");
  assert.equal(traceField("weightGram", null), "—");
});
