import test from "node:test";
import assert from "node:assert/strict";
import { liveRailPosition, mergeRailStatus } from "../src/pages/simulation/liveRailPosition.js";
import { gantryFor, railModelPosition } from "../src/pages/simulation/railDimensions.js";
import { rowFrame } from "../src/lib/rowFrame.js";

test("controller X and Z map to the rack's lower-left origin, right and up", () => {
  const position = liveRailPosition({ positionX: 240, positionZ: 120 });
  for (const rotated of [false, true]) for (const opposite of [false, true]) {
    const g = gantryFor({ frame: rowFrame({ tierCount: 3, columnCount: 5 }), rail: {}, rotated, opposite });
    const { x: localX, y: height } = railModelPosition(g, position);
    assert.ok(localX > g.left);
    assert.ok(height > g.bottom);
    assert.ok(Math.abs((localX - g.left) / g.dx - 240) < 1e-8);
    assert.ok(Math.abs((height - g.bottom) / g.dy - 120) < 1e-8);
    assert.deepEqual(liveRailPosition({ positionX: 0, positionZ: 0 }), { x: 0, z: 0 });
  }
});

test("successive BE positions track movement and preserve last position on loss", () => {
  let state = mergeRailStatus(null, { positionX: 10, positionZ: 20, online: true, homed: true, currentKind: "jog" });
  assert.deepEqual(state, { position: { x: 10, z: 20 }, stale: false, homed: true, running: true });
  state = mergeRailStatus(state, { positionX: 11, positionZ: 25, online: true, homed: true, currentKind: "jog" });
  assert.deepEqual(state.position, { x: 11, z: 25 });
  state = mergeRailStatus(state, null);
  assert.deepEqual(state, { position: { x: 11, z: 25 }, stale: true, homed: true, running: false });
  state = mergeRailStatus(state, { positionX: 12, positionZ: 30, online: true, homed: true });
  assert.deepEqual(state.position, { x: 12, z: 30 });
  assert.equal(state.stale, false);
});

test("unknown and invalid coordinates never create a false zero", () => {
  for (const input of [null, {}, { positionX: null, positionZ: 0 }, { positionX: "bad", positionZ: 0 }]) {
    assert.equal(liveRailPosition(input), null);
    assert.equal(mergeRailStatus(null, input).position, null);
  }
  assert.equal(mergeRailStatus(null, { positionX: 0, positionZ: 0, online: true, homed: false }).homed, false);
});
