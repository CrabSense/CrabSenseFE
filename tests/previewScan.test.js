import test from "node:test";
import assert from "node:assert/strict";
import { nextPreviewRound, previewPairs, previewBlocked, previewKey, previewRoute, scanPreviews } from "../src/components/rails/previewScan.js";

const rail = {
  id: "A", farmingRowId: "row", online: true, homed: true, enabled: true, lastHomedAt: "2026-12-18T05:00:00Z",
  maxX: 1900, maxZ: 900, positionX: 0, positionZ: 0, speedPercent: 50, schedulePaused: true,
  limitsEnabled: true, limitOpen: 0,
};
const slots = Array.from({ length: 15 }, (_, i) => ({
  boxId: i + 1, boxCode: "H" + (i + 1), tier: Math.floor(i / 5), column: i % 5,
  enabled: true, paused: false, stopStatus: "valid", stopX: i % 5 * 350 + 100, stopZ: Math.floor(i / 5) * 300 + 150,
}));
const order = [1, 2, 3, 4, 5, 10, 9, 8, 7, 6, 11, 12, 13, 14, 15];

function fixture() {
  const controller = new AbortController();
  const targets = [], photos = [], closed = [], steps = [];
  let current, poll;
  const api = {
    async startPreview(id, target) {
      assert.equal(id, rail.id);
      assert.equal(targets.length, photos.length);
      targets.push(target);
      poll = 0;
      current = { runId: "visit-" + target.boxId, boxId: target.boxId };
      return current;
    },
    async readPreview(id, runId) {
      assert.equal(id, rail.id);
      assert.equal(runId, current.runId);
      return { ...current, phase: ["moving", "settling", "waiting", "ready"][poll++],
        takenAt: "2026-12-18T05:01:00Z", jpegBase64: "img" + current.boxId };
    },
    async endPreview(id, runId) {
      assert.equal(id, rail.id);
      closed.push(runId);
    },
  };
  const run = options => scanPreviews({
    rail, slots, api, signal: controller.signal, onStep: (_, phase) => steps.push(phase),
    onPhoto: frame => photos.push(frame), delay: async () => {}, decode: async () => {}, ...options,
  });
  return { run, api, controller, photos, targets, closed, steps };
}

test("preview walks all placed boxes in alternating tier order and waits for each photo", async () => {
  const f = fixture();
  await f.run({ slots: [...slots].reverse() });
  assert.deepEqual(f.targets.map(t => t.boxId), order);
  for (const [i, t] of f.targets.entries()) {
    const s = slots[t.boxId - 1];
    assert.deepEqual(t, { boxId: s.boxId, x: s.stopX, z: s.stopZ, tier: s.tier, column: s.column,
      lastHomedAt: rail.lastHomedAt, count: 15 });
    assert.equal(f.photos[i].slot, s);
    assert.equal(f.photos[i].src, "data:image/jpeg;base64,img" + s.boxId);
  }
  assert.equal(f.steps.filter(p => p === "waiting").length, 15);
  assert.deepEqual(f.closed, []);
});

test("preview uses assigned boxes and refuses changed, paused or uncalibrated racks", async () => {
  const f = fixture();
  assert.equal(previewKey(rail, slots), previewKey(rail, [...slots].reverse()));
  assert.notEqual(previewKey(rail, slots), previewKey({ ...rail, lastHomedAt: "later" }, slots));
  assert.notEqual(previewKey(rail, slots), previewKey(rail, [...slots.slice(1), { ...slots[0], stopX: 30 }]));
  assert.deepEqual(previewRoute(slots.slice(4, 7)).map(s => s.boxId), [5, 7, 6]);
  for (const state of [{ online: false }, { controlDisabled: true }, { enabled: false }, { homed: false },
    { schedulePaused: false }, { waiting: 1 }, { currentKind: "goto" }, { motorsReleased: true }, { farmingRowId: null }])
    await assert.rejects(f.run({ rail: { ...rail, ...state } }));
  for (const issue of [{ paused: true }, { enabled: false }, { stopX: null }, { stopZ: 901 }, { stopStatus: "missing" }])
    assert.match(previewBlocked(rail, [...slots.slice(0, 14), { ...slots[14], ...issue }]), /H15/);
  assert.ok(previewBlocked(rail, [...slots, slots[0]]));
  assert.equal(f.targets.length, 0);
});

test("wrong run, wrong box, empty frame and connection failure never advance to the next box", async () => {
  for (const detail of [{ runId: "old" }, { boxId: 2 }, { jpegBase64: "" }, { phase: "failed" }, null]) {
    const f = fixture();
    f.api.readPreview = async () => {
      if (!detail) throw new Error("offline");
      return { runId: "visit-1", boxId: 1, phase: "ready", takenAt: rail.lastHomedAt, jpegBase64: "frame", ...detail };
    };
    await assert.rejects(f.run());
    assert.equal(f.photos.length, 0);
    assert.equal(f.targets.length, 1);
    assert.deepEqual(f.closed, ["visit-1"]);
  }
});

test("failed cancellation cannot masquerade as a successful stop", async () => {
  const f = fixture();
  f.api.endPreview = async () => { throw new Error("offline"); };
  await assert.rejects(f.run({ delay: async () => f.controller.abort() }), /Chưa xác nhận được lệnh dừng/);
  assert.equal(f.targets.length, 1);
});

test("an undecodable JPEG is not counted and the rail does not leave for the next box", async () => {
  const f = fixture();
  await assert.rejects(f.run({ decode: async () => { throw new Error("invalid"); } }), /invalid/);
  assert.equal(f.photos.length, 0);
  assert.equal(f.targets.length, 1);
});

test("stop during a move targets just that visit and resume skips only completed boxes", async () => {
  const f = fixture();
  const start = f.api.startPreview;
  f.api.startPreview = async (...args) => {
    const visit = await start(...args);
    if (visit.boxId === 3) f.controller.abort();
    return visit;
  };
  await assert.rejects(f.run(), { name: "AbortError" });
  assert.deepEqual(f.closed, ["visit-3"]);
  assert.equal(f.photos.length, 2);
  const rest = fixture();
  await rest.run({ skip: f.photos.length });
  assert.deepEqual([...f.photos, ...rest.photos].map(p => p.slot.boxId), order);
});

function capture(round, count = slots.length) {
  const photos = previewRoute(round.slots).slice(0, count).map(slot => ({
    slot,
    src: round.number + "-" + slot.boxId,
    takenAt: "2026-12-18T0" + round.number + ":00:00Z",
  }));
  return { ...round, photos };
}

test("preview compares matching IDs over 3 consecutive scans and keeps only the most recent two", () => {
  const first = capture(nextPreviewRound(null, rail, slots));
  assert.ok(previewPairs(first).every(pair => !pair.previous && pair.current));
  const second = capture(nextPreviewRound(first, rail, [...slots].reverse()));
  const third = capture(nextPreviewRound(second, rail, slots));
  for (const round of [second, third]) {
    // Names and response order can change between requests.
    const pairs = previewPairs({ ...round, previous: [...round.previous].reverse(), slots: slots.map(s => ({ ...s, boxCode: "new-" + s.boxId })) });
    assert.equal(pairs.length, 15);
    for (const { previous, current, slot } of pairs) {
      assert.equal(previous.src, (round.number - 1) + "-" + slot.boxId);
      assert.equal(current.src, round.number + "-" + slot.boxId);
      assert.ok(Date.parse(current.takenAt) > Date.parse(previous.takenAt));
    }
  }
  assert.equal(third.previous, second.photos);
  assert.equal(third.previous.length + third.photos.length, 30);
  assert.ok(!JSON.stringify(third).includes('"src":"1-'));
});

test("interruption and resume retain the same comparison and never label a pending box as captured", () => {
  const first = capture(nextPreviewRound(null, rail, slots));
  const second = capture(nextPreviewRound(first, rail, slots), 7);
  const partial = previewPairs(second);
  assert.equal(partial.filter(p => p.current && p.previous).length, 7);
  assert.equal(partial.filter(p => p.previous && !p.current).length, 8);
  const back = nextPreviewRound(second, rail, [...slots].reverse());
  assert.equal(back, second);
  assert.equal(back.previous, first.photos);
  assert.equal(back.photos.length, 7);
  const finished = capture(back);
  assert.equal(finished.number, 2);
  assert.equal(previewPairs(finished).filter(p => p.current && p.previous).length, 15);
});

test("never compare images from a different rack, camera, calibration or replacement box", () => {
  const session = capture(nextPreviewRound(null, rail, slots));
  const changed = [
    ...[{ id: "other" }, { farmingRowId: "new" }, { controllerDeviceId: "other" },
      { cameraDeviceId: "other" }, { lastHomedAt: "later" }].map(changes => [{ ...rail, ...changes }, slots]),
    [rail, slots.slice(1)],
    [rail, [{ ...slots[0], boxId: 777 }, ...slots.slice(1)]],
    [rail, [{ ...slots[0], stopZ: 98 }, ...slots.slice(1)]],
  ];
  for (const [nextRail, nextSlots] of changed) {
    const next = nextPreviewRound(session, nextRail, nextSlots);
    assert.equal(next.number, 1);
    assert.deepEqual(next.previous, []);
    assert.deepEqual(previewPairs(next), []);
  }
  assert.deepEqual(previewPairs(null), []);
});
