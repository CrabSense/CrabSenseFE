import test from "node:test";
import assert from "node:assert/strict";
import { createRailScan, railStop } from "../src/pages/simulation/railScan.js";

const place = { row: { id: "r" }, rail: { id: "slide", operationMode: "Simulation" } };
const locations = Array.from({ length: 15 }, (_, index) => ({
  row: place.row,
  box: {
    id: String(index + 1), columnNumber: index % 5 + 1,
    tierNumber: 1 + Math.floor(index / 5), crabCount: 1,
  },
}));

function run(scan) {
  const shots = [];
  for (let i = 0; i < 1000; i++) {
    const before = scan.state.phase;
    const box = scan.tick(.1);
    if (box) {
      assert.equal(before, "settling");
      assert.deepEqual(scan.position, railStop(box));
      shots.push(box.id);
    }
  }
  return shots;
}

test("a 3 by 5 scan settles at every stop once in alternating order", () => {
  const scan = createRailScan(place, [...locations].reverse());
  scan.start();
  const path = ["1","2","3","4","5","10","9","8","7","6","11","12","13","14","15"];
  assert.deepEqual(run(scan), path);
  assert.equal(scan.state.phase, "done");
  assert.equal(scan.state.count, 15);
  assert.deepEqual(scan.position, { x: 1404, z: 640 });
  scan.start();
  assert.deepEqual(run(scan), path);
});

test("only live crabs on this rail are scanned, an empty box can be viewed manually", () => {
  const empty = { row: place.row, box: { ...locations[0].box, crabCount: 0, crabTag: "old" } };
  const scan = createRailScan(place, [empty, locations[8], { ...locations[6], row: { id: "elsewhere" } }]);
  scan.start();
  assert.deepEqual(run(scan), ["9"]);
  scan.move("7");
  assert.deepEqual(run(scan), []);
  scan.move("1");
  assert.deepEqual(run(scan), ["1"]);
  assert.equal(scan.state.phase, "ready");
  const vacant = createRailScan(place, [empty]);
  vacant.start();
  assert.equal(vacant.state.phase, "home");
  assert.deepEqual(run(vacant), []);
  for (const mode of ["Hardware", undefined]) {
    assert.equal(createRailScan({ ...place, rail: { operationMode: mode } }, locations), null);
  }
});

test("pause holds both movement and exposure, speed changes work in flight", () => {
  const scan = createRailScan(place, locations);
  scan.move("15");
  scan.tick(.2);
  const current = scan.position;
  assert.ok(current.x > 0 && current.z > 0);
  scan.pause();
  assert.equal(scan.tick(10), undefined);
  assert.equal(scan.position, current);
  scan.setSpeed(4);
  scan.pause();
  scan.tick(.8);
  assert.equal(scan.state.phase, "settling");
  scan.pause();
  assert.equal(scan.tick(1), undefined);
  scan.pause();
  assert.equal(scan.tick(.1).id, "15");
  assert.deepEqual(run(scan), []);
});

test("returning to the origin cancels pending shots and does not require a first box", () => {
  const scan = createRailScan(place, locations.slice(4));
  scan.start();
  scan.tick(4);
  scan.home();
  assert.deepEqual(run(scan), []);
  assert.deepEqual(scan.position, { x: 0, z: 0 });
  assert.equal(scan.state.phase, "home");
  assert.equal(scan.state.box, undefined);
});
