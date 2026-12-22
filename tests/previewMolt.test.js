import test from "node:test";
import assert from "node:assert/strict";
import {
  checkedResult, comparisonBody, sameCrab, summarizeMolt, withMoltResults,
} from "../src/components/rails/previewMolt.js";

const homed = "2026-12-18T03:00:00Z";
function pair(boxId) {
  const slot = { boxId, crabCodes: ["CR-1"] };
  return {
    slot,
    previous: { slot, runId: boxId + "-1", src: "data:image/jpeg;base64,AQI=" },
    current: { slot, runId: boxId + "-2", src: "data:image/jpeg;base64,AwQ=" },
  };
}
const entry = (p, decision) => [p.slot.boxId, { before: p.previous.runId, after: p.current.runId, result: { decision } }];

test("send exactly the two JPEG payloads and identifiers for a single box", () => {
  const { previous, current } = pair("box1");
  assert.deepEqual(comparisonBody(previous, current, homed), {
    boxId: "box1", previousRunId: "box1-1", currentRunId: "box1-2", lastHomedAt: homed,
    previous: "AQI=", current: "AwQ=",
  });
  assert.throws(() => comparisonBody(previous, previous, homed));
  assert.throws(() => comparisonBody(previous, pair("box2").current, homed));
  assert.throws(() => comparisonBody(previous, { ...current, src: "file.jpg" }, homed));
  assert.throws(() => comparisonBody(previous, current, null));
});

test("AI responses must match the exact box and both visits", () => {
  const p = pair("box1");
  const request = comparisonBody(p.previous, p.current, homed);
  const result = {
    decision: "newMolt", modelVersion: "test",
    previous: { label: "normal", confidence: 0.87, objectCount: 1 },
    current: { label: "molt", confidence: 0.96, objectCount: 2 },
  };
  const response = { boxId: "box1", previousRunId: "box1-1", currentRunId: "box1-2", result };
  assert.equal(checkedResult(request, response), result);
  for (const key of ["boxId", "previousRunId", "currentRunId"])
    assert.throws(() => checkedResult(request, { ...response, [key]: "unrelated" }));
  for (const invalid of [{ ...result, decision: "unknown" }, { ...result, previous: null },
    { ...result, current: { ...result.current, confidence: 1.3 } }])
    assert.throws(() => checkedResult(request, { ...response, result: invalid }));
});

test("summarize partial rounds and flag only a new or continuing molt from the latest pair", () => {
  const pairs = Array.from({ length: 15 }, (_, i) => pair("box" + (i + 1)));
  const reports = new Map(pairs.slice(0, 14).map((p, i) =>
    entry(p, ["normal", "newMolt", "stillMolt", "review"][i] || "normal")));
  const incomplete = summarizeMolt(withMoltResults(pairs.map(p => ({ ...p, current: undefined })), reports));
  assert.equal(incomplete.total, 0);
  const summary = summarizeMolt(withMoltResults(pairs, reports));
  assert.equal(summary.processed, 14);
  assert.equal(summary.total, 15);
  assert.deepEqual(summary.harvest.map(p => p.slot.boxId), ["box2", "box3"]);
  assert.deepEqual(summary.review.map(p => p.slot.boxId), ["box4"]);
  assert.deepEqual(summary.pending.map(p => p.slot.boxId), ["box15"]);
  const third = pairs.map(p => ({ ...p, previous: p.current, current: { ...p.current, runId: p.slot.boxId + "-3" } }));
  const fresh = summarizeMolt(withMoltResults(third, reports));
  assert.equal(fresh.harvest.length, 0);
  assert.equal(fresh.pending.length, 15);
});

test("replacing the crab requires manual review even if an old result would flag this box", () => {
  assert.equal(sameCrab({ crabCodes: ["a", "b"] }, { crabCodes: ["b", "a"] }), true);
  const p = pair("box1");
  p.current.slot = { boxId: p.slot.boxId, crabCodes: ["CR-2"] };
  const summary = summarizeMolt(withMoltResults([p], new Map([entry(p, "newMolt")])));
  assert.equal(summary.harvest.length, 0);
  assert.equal(summary.pending.length, 0);
  assert.equal(summary.review[0].slot.boxId, "box1");
});
