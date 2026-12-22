import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { rowFrame } from "../src/lib/rowFrame.js";
import { bin, boxLocations } from "../src/lib/boxPositions.js";
import { hasLiveCrab, appearanceId, hasShell, isMoltBox, rehearseHarvest } from "../src/pages/simulation/crab/stock.js";
import { buildCrabs } from "../src/pages/simulation/crab/crabSchool.js";
import { buildBoxes, boxPicker } from "../src/pages/simulation/crabBoxes.js";
import { readFileSync } from "node:fs";

test("live allocation count overrides stale tags, status and flags", () => {
  const empty = [
    { crabCount: 0, isOccupied: true, crabId: "old" },
    { status: "occupied", crabTag: "CRAB-01" },
    { isOccupied: false, crabId: "harvested" },
    {},
  ];
  assert.equal(empty.some(hasLiveCrab), false);
  assert.ok(hasLiveCrab({ crabCount: 1, isOccupied: false }));
  assert.ok(hasLiveCrab({ isOccupied: true }));
  assert.ok(hasLiveCrab({ crabId: "active" }));
  const scene = new T.Scene();
  assert.equal(buildCrabs(scene, empty.map(box => ({ box })), 1), null);
  assert.equal(scene.children.length, 0);
});

test("appearance follows the crab between boxes", () => {
  assert.equal(appearanceId({ id: "B01", crabId: "same" }), appearanceId({ id: "B02", crabId: "same" }));
});

const alerted = { id: "B01", crabId: "crab-7", crabCount: 1, hasMoltAlert: true, crabInBoxSince: "start" };
const trial = { crabId: "crab-7", since: "start", stage: "shell" };
const atOrigin = box => ({ box, x: 0, y: 0, z: 0, angle: 0 });

test("only current molting evidence generates a shell and rehearsal cannot hide replacement stock", () => {
  const ordinary = { ...alerted, hasMoltAlert: false, alertCount: 3, crabCondition: "premolt" };
  assert.equal(isMoltBox(ordinary), false);
  assert.equal(isMoltBox({ ...ordinary, crabCondition: "softshell" }), true);
  assert.equal(hasShell({ ...alerted, crabCount: 0 }), false);
  for (const changed of [ordinary, { ...alerted, crabCount: 0 }, { ...alerted, crabId: "another" },
    { ...alerted, crabInBoxSince: "new" }]) {
    assert.equal(rehearseHarvest(changed, trial), changed);
  }
  const shell = rehearseHarvest(alerted, trial);
  assert.ok(hasShell(shell) && !hasLiveCrab(shell));
  const empty = rehearseHarvest(alerted, { ...trial, stage: "empty" });
  assert.ok(!hasShell(empty) && !hasLiveCrab(empty));
  assert.equal(buildCrabs(new T.Scene(), [atOrigin(empty)], 1), null);
  assert.equal(alerted.crabCount, 1);
});

test("detail can alternate between normal, soft + shed, shell only and empty without ghost instances", () => {
  const scene = new T.Scene();
  const normal = { ...alerted, hasMoltAlert: false };
  const school = buildCrabs(scene, [atOrigin(normal)], 1000, true);
  const body = scene.getObjectByName("crab-shell"), palm = scene.getObjectByName("crab-palm");
  const variants = () => Array.from({ length: body.count }, (_, i) => body.geometry.attributes.variation.getX(i));
  assert.deepEqual(variants(), [0]);
  school.inspect(atOrigin(alerted));
  assert.deepEqual(variants(), [1, -1]);
  assert.equal(palm.count, 4);
  const start = body.instanceMatrix.array.slice();
  school.update(0.7);
  assert.notDeepEqual(body.instanceMatrix.array.slice(0, 16), start.slice(0, 16));
  assert.deepEqual(body.instanceMatrix.array.slice(16), start.slice(16));
  school.inspect(atOrigin(rehearseHarvest(alerted, trial)));
  assert.deepEqual(variants(), [-1]);
  assert.equal(palm.count, 2);
  assert.deepEqual(body.instanceMatrix.array.slice(0, 16), start.slice(16));
  school.inspect(atOrigin(rehearseHarvest(alerted, { ...trial, stage: "empty" })));
  assert.ok(scene.children.every(mesh => mesh.count === 0 && !mesh.visible));
  school.inspect(atOrigin(normal));
  assert.deepEqual(variants(), [0]);
  assert.ok(body.visible);
  school.dispose();
});

test("a selected alert returns to amber and cleaning restores the stock blue", () => {
  const scene = new T.Scene(), canvas = new EventTarget();
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
  const vertices = new Float32Array(readFileSync(new URL("../src/pages/simulation/crab-box.bin", import.meta.url)).buffer);
  const locations = [atOrigin(alerted), { ...atOrigin(rehearseHarvest(alerted, { ...trial, stage: "empty" })), x: 400 }];
  const meshes = buildBoxes(scene, locations, vertices, 1000);
  const color = i => { const c = new T.Color(); meshes[0].getColorAt(i, c); return c.getHex(); };
  const camera = new T.OrthographicCamera(-200, 200, 200, -200, .1, 2000);
  camera.position.z = 1000;
  camera.updateMatrixWorld();
  const picker = boxPicker(canvas, camera, meshes, locations, () => {}, () => {});
  assert.equal(color(0), 0xff9824);
  assert.equal(color(1), 0x1164aa);
  for (const type of ["pointerdown", "pointerup"]) {
    canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, isPrimary: true, button: 0, clientX: 50, clientY: 50 }));
  }
  assert.equal(color(0), 0x0aa595);
  picker.clear();
  assert.equal(color(0), 0xff9824);
  picker.dispose();
});

test("walking crabs and claws stay in their own occupied slots on a rotated rack", () => {
  const row = { id: "R", tierCount: 3, columnCount: 5 };
  const rack = { row, frame: rowFrame(row), x: 700, z: -820, rotated: true, opposite: true };
  const box = { farmingRowId: row.id, tierNumber: 1, columnNumber: 1, crabCount: 1 };
  const locations = boxLocations([rack], [
    { ...box, id: "B15", tierNumber: 3, columnNumber: 5 },
    { ...box, id: "unassigned", columnNumber: null },
    { ...box, id: "other", farmingRowId: "R2", columnNumber: 3 },
    { ...box, id: "B02", columnNumber: 2, crabCount: 0 },
    { ...box, id: "B01" },
  ]);
  const scene = new T.Scene();
  const crabs = buildCrabs(scene, locations, 1000);
  const shells = scene.getObjectByName("crab-shell");
  const claws = scene.getObjectByName("crab-palm");
  assert.equal(shells.count, 2);
  assert.equal(claws.count, 4);
  const toes = scene.getObjectByName("crab-toe");
  const start = toes.instanceMatrix.array.slice();
  const matrix = new T.Matrix4(), vertex = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);
  for (const time of [0, 1.2, 2.5, 4.8]) {
    crabs.update(time);
    for (const [index, slot] of [locations[0], locations[2]].entries()) {
      const center = new T.Vector3(slot.x, slot.y + .002, slot.z);
      for (const mesh of [shells, claws, toes]) {
        const { position } = mesh.geometry.attributes;
        const count = mesh.count / shells.count;
        for (let i = 0; i < count; i++) {
          mesh.getMatrixAt(index * count + i, matrix);
          for (let j = 0; j < position.count; j++) {
            vertex.fromBufferAttribute(position, j).applyMatrix4(matrix).sub(center).applyAxisAngle(up, -slot.angle);
            assert.ok(Math.abs(vertex.x) < bin.width / 2 && Math.abs(vertex.z) < bin.depth / 2 &&
              Math.abs(vertex.y) < bin.height / 2, mesh.name);
          }
        }
      }
    }
  }
  assert.notDeepEqual(toes.instanceMatrix.array, start);
  crabs.dispose();
});
