import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rowFrame, rack } from "../src/lib/rowFrame.js";
import { boxLocations } from "../src/lib/boxPositions.js";
import { gantryFor } from "../src/pages/simulation/railDimensions.js";

test("the original STL frame and X slide ship together", () => {
  const bin = readFileSync(new URL("../src/pages/simulation/part03-hnc.bin", import.meta.url));
  assert.equal(bin.length, 389232);
  assert.ok(bin.length / 36 > 10262);
});

test("first camera aligns with bottom left bin even after rotation, reversal and offset", () => {
  const row = { id: "A", tierCount: 3, columnCount: 5 };
  const frame = rowFrame(row);
  const rail = { offsetXmm: 32, offsetYmm: 18, offsetZmm: 15 };
  for (const rotated of [true, false]) for (const opposite of [true, false]) {
    const place = { x: 120, z: -820, frame, row, rail, rotated, opposite };
    const g = gantryFor(place);
    const [box] = boxLocations([place], [{ farmingRowId: "A", tierNumber: 1, columnNumber: 1 }]);
    assert.equal(g.angle, box.angle);
    const x = (g.x + g.left) / g.dx;
    assert.ok(Math.abs(box.x - (place.x + x * Math.cos(g.angle))) < .001);
    assert.ok(Math.abs(box.z - (place.z - x * Math.sin(g.angle))) < .001);
    assert.ok(g.lensZ + g.z > frame.depth * g.dx / 2);
    assert.ok(g.bottom > rack.firstShelf * g.dy);
  }
});

test("free spans grow with column and tier pitch, the head and profiles keep their scale", () => {
  const rail = {};
  const make = (tierCount, columnCount) => gantryFor({ frame: rowFrame({tierCount, columnCount}), rail });
  const small = make(1, 1);
  const large = make(4, 7);
  assert.equal(small.bottom, large.bottom);
  assert.equal(small.dx, large.dx);
  assert.equal(small.lensZ, large.lensZ);
  assert.ok(Math.abs(large.top - small.top - 3 * rack.rise * large.dy) < 1e-6);
  assert.ok(Math.abs(2 * (large.halfWidth - small.halfWidth) - 6 * (rack.boxWidth + rack.gap) * large.dx) < 1e-6);
});
