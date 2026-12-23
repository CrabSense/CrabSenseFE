import test from "node:test";
import assert from "node:assert/strict";
import { calibrationPreview, readMm, referenceCells } from "../src/components/rails/rackCalibration.js";
import { boxMoveBlockReason, gridLayout, moveBlockReason, rackHomeBlock, viewPose } from "../src/components/rails/railModel.js";

const rail = {
  farmingRowId: "a", enabled: true, online: true, homed: true, lastHomedAt: "2026-12-01T00:00:00Z",
  tiers: 3, columns: 5, maxX: 1800, maxZ: 900, positionX: 801, positionZ: 452,
  limitsEnabled: true, limitOpen: 0,
};
const slots = Array.from({ length: 15 }, (_, i) => ({ boxId: i + 1, tier: Math.floor(i / 5), column: i % 5 }));
const marks = { lowerLeft: { x: 100, z: 150 }, lowerRight: { x: 1500, z: 154 }, upperLeft: { x: 102, z: 750 } };

test("three real centres align all fifteen cells while preserving tier 1 at the bottom", () => {
  const plan = calibrationPreview(rail, slots, marks);
  assert.equal(plan.body.lastHomedAt, rail.lastHomedAt);
  assert.equal(plan.points.size, 15);
  assert.deepEqual(plan.points.get(8), { x: 801, z: 452 });
  assert.deepEqual(plan.points.get(15), { x: 1502, z: 754 });
  const measured = slots.map(s => ({ ...s, stopX: plan.points.get(s.boxId).x, stopZ: plan.points.get(s.boxId).z }));
  const { rows } = gridLayout(3, 5, measured, true);
  assert.equal(rows[0][4].slot.boxId, 15);
  assert.equal(rows[2][0].name, "Tầng 1 · Cột 1");
  assert.deepEqual(viewPose(rail), { x: 801, z: 452 });
  assert.deepEqual(slots[7], { boxId: 8, tier: 1, column: 2 });
});

test("empty corners, a single tier or column, and one box need no dummy slots", () => {
  assert.equal(calibrationPreview(rail, [slots[7]], marks).points.size, 1);
  for (const [tiers, columns, n] of [[1, 5, 2], [3, 1, 2], [1, 1, 1]]) {
    const refs = referenceCells(tiers, columns);
    assert.equal(refs.length, n);
    const sample = Object.fromEntries(refs.map(({ key }) => [key, marks[key]]));
    const plan = calibrationPreview({ ...rail, tiers, columns }, [slots[0]], sample);
    assert.deepEqual(plan.points.get(1), marks.lowerLeft);
  }
});

test("invalid dimensions, reversed axes and an extrapolated corner beyond travel block preview", () => {
  assert.equal(readMm(" 100,25 "), 100.25);
  for (const invalid of ["", "1e2", "1.234", "NaN", "-5", null]) assert.equal(readMm(invalid), null);
  assert.ok(calibrationPreview({ ...rail, maxX: 0 }, slots, marks).error);
  for (const lowerRight of [{ x: 1, z: 150 }, { x: 100, z: 200 }, { x: 1800, z: 154 }, null]) {
    assert.ok(calibrationPreview(rail, slots, { ...marks, lowerRight }).error);
  }
});

test("only permitted, confirmed and calibrated rack targets can be visited", () => {
  const box = { ...slots[7], stopStatus: "valid", stopX: 801, stopZ: 452 };
  assert.equal(boxMoveBlockReason(rail, box), "");
  for (const state of [{ enabled: false }, { controlDisabled: true }, { online: false }, { currentKind: "home" }, { motorsReleased: true }]) {
    assert.ok(rackHomeBlock({ ...rail, ...state }));
    assert.ok(moveBlockReason({ ...rail, ...state }));
  }
  for (const state of [{ lastHomedAt: null }, { homed: false }, { error: true }, { maxZ: 0 }])
    assert.ok(moveBlockReason({ ...rail, ...state }));
  assert.ok(boxMoveBlockReason(rail, { ...box, stopStatus: "needs_check" }));
  assert.ok(boxMoveBlockReason(rail, { ...box, stopZ: 901 }));
});
