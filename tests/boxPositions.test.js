import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Box3, Raycaster, Scene, Vector3 } from "three";
import { rowFrame } from "../src/lib/rowFrame.js";
import { rackSlots, boxLocations, slotKey, toggleBoxSlot } from "../src/lib/boxPositions.js";
import { buildBoxes } from "../src/pages/simulation/crabBoxes.js";
import { buildRackCovers } from "../src/pages/simulation/rackCover.js";

const row = { id: "rack", tierCount: 3, columnCount: 5 };
const frame = rowFrame(row);
const rack = { row, frame, x: 80, z: -120 };
const box = (tierNumber, columnNumber) => ({ farmingRowId: row.id, tierNumber, columnNumber });

test("manual choices preserve click order, allow deselection at the limit and renumber remaining cells", () => {
  const first = box(3,5), second = box(1,1), third = box(2,3);
  let selected = toggleBoxSlot([], first, 2);
  selected = toggleBoxSlot(selected, second, 2);
  assert.deepEqual(selected.map(slotKey), ["3-5", "1-1"]);
  assert.deepEqual(toggleBoxSlot(selected, third, 2), selected);
  selected = toggleBoxSlot(selected, box(3,5), 2);
  assert.deepEqual(selected.map(slotKey), ["1-1"]);
  selected = toggleBoxSlot(selected, third, 2);
  assert.deepEqual(selected.map(slotKey), ["1-1", "2-3"]);
  assert.deepEqual(toggleBoxSlot([], first, 0), []);
});

test("free cells advance left to right from the bottom and preserve gaps", () => {
  const items = [box(1, 4), box(1, 1), box(3, 2), box(2, 1)];
  const { slots, missing } = rackSlots(frame, items);
  assert.equal(slots.length, 15);
  assert.deepEqual(missing, []);
  assert.deepEqual(slots.filter(s => !s.box).slice(0,4).map(s => [s.tierNumber, s.columnNumber]),
    [[1, 2], [1, 3], [1, 5], [2, 2]]);
  assert.equal(slots[11].box, items[2]);
});

test("invalid, duplicate and legacy positions never create phantom boxes", () => {
  const valid = box(2, 3);
  const invalid = [box(2, 3), box(4, 1), box(1, 6), box(0, 2), box(null, null), box(1, null)];
  assert.deepEqual(rackSlots(frame, [valid, ...invalid]).missing, invalid);
  const elsewhere = { ...box(1, 2), farmingRowId: "other" };
  const placements = boxLocations([rack], [valid, ...invalid, elsewhere]);
  assert.deepEqual(placements.map(p => p.box), [valid]);
  assert.deepEqual(boxLocations([rack], []), []);
});

test("column 1 stays left of centre from the front at all four orientations", () => {
  for (const [rotated, opposite, dx, dz] of [
    [false, false, -702, 0], [true, false, 0, 702],
    [false, true, 702, 0], [true, true, 0, -702],
  ]) {
    const [first, last] = boxLocations([{ ...rack, rotated, opposite }], [box(3, 5), box(1, 1)]);
    assert.deepEqual([first.x, first.z], [rack.x + dx, rack.z + dz]);
    assert.deepEqual([last.x, last.z], [rack.x - dx, rack.z - dz]);
    assert.ok(Math.abs(last.y - first.y - 640) < 1e-8);
    assert.equal(Math.round(-702 * Math.cos(first.angle)) || 0, dx);
    assert.equal(Math.round(702 * Math.sin(first.angle)) || 0, dz);
  }
});

test("the original model fits 15 bays, with a separate transparent front per box", () => {
  const raw = readFileSync(new URL("../src/pages/simulation/crab-box.bin", import.meta.url));
  const vertices = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  const inventory = Array.from({ length: 15 }, (_, i) => box(1 + Math.floor(i / 5), i % 5 + 1));
  const locations = boxLocations([{ ...rack, x: 0, z: 0 }], inventory);
  const scene = new Scene();
  const [body, door] = buildBoxes(scene, locations, vertices, 1);
  assert.equal(body.count, 15);
  assert.equal(door.count, 15);
  assert.ok(door.material.transparent);
  const bounds = new Box3().setFromObject(scene);
  const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-5, a + " != " + b);
  close(bounds.max.x - bounds.min.x, 1.74);
  close(bounds.max.z - bounds.min.z, .41107232);
  close(bounds.min.y, .782);
  close(bounds.max.y, 1.6342);
  assert.ok(new Box3().setFromObject(door).min.z > 0);
});

test("one continuous lid per populated tier clears the shelf and all three pipe slots", () => {
  const inventory = Array.from({ length: 15 }, (_, i) => box(1 + Math.floor(i / 5), i % 5 + 1));
  const locations = boxLocations([{ ...rack, x: 0, z: 0 }], inventory);
  const covers = buildRackCovers(new Scene(), locations, 1000);
  const panels = covers.getObjectByName("continuous-sheet");
  assert.equal(panels.count, 3);
  assert.equal(covers.getObjectByName("orange-tabs").count, 12);
  assert.equal(covers.getObjectByName("handles").count, 6);
  const bounds = new Box3().setFromObject(covers);
  assert.ok(bounds.max.x < frame.length/2 - 60);
  assert.ok(bounds.max.y < 780 + 3 * 320 - 46);
  for (let tier = 0; tier < 3; tier++) {
    const rim = 780 + tier * 320 + 212.2 + .002;
    for (let i = -4; i <= 4; i++) {
      for (const z of [-185, 0, 123]) {
        const ray = new Raycaster(new Vector3(351 * i/2, rim+55, z), new Vector3(0,-1,0), 0, 55);
        assert.ok(ray.intersectObject(panels).length);
      }
    }
    for (const [fromBack, down, radius] of [[247,22.7,13.5], [177,51,17], [82,51,17]]) {
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI/8;
        const origin = new Vector3(-900, rim-down+radius*Math.sin(a), fromBack-411.07232/2+radius*Math.cos(a));
        const ray = new Raycaster(origin, new Vector3(1,0,0), 0, 1800);
        assert.equal(ray.intersectObject(covers).length, 0);
      }
    }
  }
});

test("sparse racks keep one sheet across gaps, aligned after rotation, with no lids on empty levels", () => {
  const scene = new Scene();
  assert.equal(buildRackCovers(scene, [], 1000), null);
  const places = [{ ...rack, rotated: true, opposite: true }];
  const locations = boxLocations(places, [box(1,5), box(1,2)]);
  const covers = buildRackCovers(scene, locations.reverse(), 1000);
  const panel = covers.getObjectByName("continuous-sheet");
  assert.equal(panel.count, 1);
  const bounds = new Box3().setFromObject(panel);
  assert.ok(Math.abs(bounds.min.z - (rack.z - 351 - 172.5)) < .01);
  assert.ok(Math.abs(bounds.max.z - (rack.z + 702 + 172.5)) < .01);
  const solo = buildRackCovers(scene, boxLocations(places, [box(2,3)]), 1000);
  assert.equal(solo.getObjectByName("handles").count, 1);
  assert.equal(solo.getObjectByName("orange-tabs").count, 2);
});
