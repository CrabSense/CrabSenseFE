import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Scene, Vector3 } from "three";
import { rowFrame, rack } from "../src/lib/rowFrame.js";
import { planRacks } from "../src/pages/simulation/rackPlan.js";
import { buildRacks } from "../src/pages/simulation/rackFrame.js";

const row = { id: "one", farmingAreaId: "A", tierCount: 3, columnCount: 5 };

test("standard frame, resized frame and invalid configurations", () => {
  assert.deepEqual(rowFrame(row), { tiers: 3, columns: 5, capacity: 15, length: 1900, depth: 550, height: 1750 });
  assert.deepEqual(rowFrame({ tierCount: "4", columnCount: "6" }),
    { tiers: 4, columns: 6, capacity: 24, length: 2251, depth: 550, height: 2070 });
  assert.equal(rowFrame({ tierCount: 10, columnCount: 50 }).capacity, 500);
  for (const [tierCount, columnCount] of [[0, 5], [3, null], [2, 1.5], [2, -1], ["", 2], [10, 51]]) {
    assert.equal(rowFrame({ tierCount, columnCount }), null);
  }
});

test("only active configured rows in the chosen room have frames", () => {
  const rows = [row, { ...row, id: "two" }, { ...row, isActive: false }, { ...row, farmingAreaId: "B" },
    { ...row, tierCount: null, columnCount: null }, { ...row, tierCount: 10 }];
  const { places, missing, outside } = planRacks(rows, "A", 3000, 2900, 2500);
  assert.equal(places.length, 2);
  assert.equal(missing.length, 1);
  assert.equal(outside.length, 1);
  assert.equal(places[0].opposite, false);
  assert.equal(places[1].opposite, true);
  assert.equal(places[1].z - places[0].z - rack.depth, 1200);
});

test("a standard rack only fits when the 300/500/1200 mm clearances are available", () => {
  for (const [length, depth] of [[2899, 2050], [2900, 2049], [2500, 2000], [2049, 2900]]) {
    assert.deepEqual(planRacks([row], "A", length, depth, 2500).outside, [row]);
  }
  for (const [length, depth] of [[2900, 2050], [2500, 2900], [3500, 2500]]) {
    const { places } = planRacks([row], "A", length, depth, 2500);
    assert.equal(places.length, 1);
    const scene = new Scene();
    buildRacks(scene, places, 1000);
    const { min, max } = new Box3().setFromObject(scene);
    const rotated = length < 2900;
    assert.equal(places[0].rotated, rotated);
    const along = rotated ? "z" : "x";
    const across = rotated ? "x" : "z";
    const halfWidth = (rotated ? depth : length) / 2;
    const halfReach = (rotated ? length : depth) / 2;
    assert.equal(Math.round(halfReach + min[across]), 300);
    assert.ok(Math.round(halfReach - max[across]) >= 1200);
    assert.equal(Math.round(halfWidth + min[along]), halfWidth - 950);
    assert.equal(Math.round(halfWidth - max[along]), halfWidth - 950);
  }
});

test("side-by-side racks stay centered and competing frames cannot narrow the aisle", () => {
  const two = [row, { ...row, id: "two" }];
  const { places } = planRacks(two, "A", 5000, 2050, 2500);
  assert.deepEqual(places.map(p => [p.x, p.z]), [[-1050, -450], [1050, -450]]);
  assert.deepEqual(planRacks(two, "A", 2900, 2899, 2500).outside, [two[1]]);
});

test("racks around corners never intrude on another rack's 1200 mm aisle", () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ ...row, id: i }));
  for (const [length, depth] of [[4000, 4000], [7000, 6000], [3000, 5500], [5000, 2500]]) {
    const { places, outside } = planRacks(rows, "A", length, depth, 2500);
    assert.equal(new Set([...places.map(p => p.row), ...outside]).size, rows.length);
    if (length === 4000) assert.equal(places.length, 4);
    for (const p of places) {
      const along = p.rotated ? p.z : p.x;
      const across = p.rotated ? p.x : p.z;
      const side = p.opposite ? -1 : 1;
      assert.equal((p.rotated ? length : depth) / 2 + side * across - 275, 300);
      assert.ok((p.rotated ? depth : length) / 2 - Math.abs(along) - 950 >= 500);
      for (const other of places) {
        if (other === p) continue;
        const turned = p.rotated !== other.rotated;
        if (Math.abs((p.rotated ? other.z : other.x) - along) >= 950 + (turned ? 275 : 950)) continue;
        const delta = side * ((p.rotated ? other.x : other.z) - across);
        assert.ok(delta - (turned ? 950 : 275) >= 275 + 1200);
      }
    }
  }
});

test("rendered metalwork matches frame dimensions and shelf elevations", () => {
  for (const config of [row, { ...row, tierCount: 1, columnCount: 1 }, { ...row, tierCount: 4, columnCount: 6 }]) {
    const scene = new Scene();
    const { places } = planRacks([config], "A", 6000, 4000, 3000);
    buildRacks(scene, places, 1000);
    const box = new Box3().setFromObject(scene);
    const frame = places[0].frame;
    const size = box.getSize(new Vector3()).toArray().map(Math.round);
    assert.deepEqual(size, [frame.length, frame.height, frame.depth]);
    const rails = scene.children[1];
    const levels = new Set();
    for (let i = 0; i < rails.count; i++) {
      const m = rails.instanceMatrix.array.slice(i * 16, (i + 1) * 16);
      if (m[5] === 46) levels.add(Math.round(m[13] + 23));
    }
    assert.deepEqual([...levels], Array.from({length: frame.tiers}, (_, i) => 780 + 320 * i));
  }
});
