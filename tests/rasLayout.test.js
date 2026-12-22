import test from "node:test";
import assert from "node:assert/strict";
import { activeRacks, applyFloorPlan, bounds, preset, problems, RAS, restorePlan, roomSize,
  serializePlan, walkway } from "../src/pages/simulation/floorPlan.js";
import { planRacks } from "../src/pages/simulation/rackPlan.js";

const room = roomSize({ lengthMeters: 6, widthMeters: 4, heightMeters: 3 });
const row = { farmingAreaId: "a", columnCount: 5, tierCount: 3 };
const rows = ["01", "02"].map(id => ({ ...row, id, name: "Dãy " + id }));
const active = activeRacks(rows, "a");
const automatic = planRacks(rows, "a", room.width, room.depth, room.height);

test("parallel racks face one another and share a 120 cm aisle", () => {
  const { items } = preset(room, active, "parallel");
  assert.equal(problems(room, items).size, 0);
  const [left, right, ras] = items;
  assert.deepEqual([left.angle, right.angle], [90, 270]);
  assert.deepEqual(walkway(left), walkway(right));
  assert.equal(bounds(right).left - bounds(left).right, 1200);
  assert.equal(bounds(ras).top, 0);
  assert.ok(bounds(ras).bottom <= bounds(left).top);
  const preview = applyFloorPlan(automatic, room, active);
  assert.equal(preview.places[1].opposite, true);
  assert.equal(preview.ras.z, -1600);
});

test("horizontal preset places racks end to end and wraps additional racks", () => {
  const extra = [...active, ...active.map(({row,frame}) => ({row:{...row,id:row.id+"a"},frame}))];
  const space = { ...room, depth: 5000 };
  const { items } = preset(space, extra, "horizontal");
  assert.equal(problems(space, items).size, 0);
  assert.equal(items[0].angle, 0);
  assert.equal(items[0].z, items[1].z);
  assert.ok(bounds(items[1]).left > bounds(items[0]).right);
  assert.equal(walkway(items[0]).bottom, bounds(items[2]).top);
});

test("saved layouts reference the row ID and preserve exact angles and centre offsets in 3D", () => {
  const plan = preset(room, active, "horizontal");
  Object.assign(plan.items[0], { angle: 180, x: 1700, z: 3000 });
  Object.assign(plan.items[1], { angle: 270, x: 5000, z: 2100 });
  Object.assign(plan.items[2], { angle: 90, width: 2100, depth: 400, x: 250, z: 1500 });
  assert.equal(problems(room, plan.items).size, 0);
  const saved = JSON.parse(JSON.stringify(serializePlan(plan)));
  assert.deepEqual(Object.keys(saved.items[0]), ["id","x","z","angle"]);
  const restored = restorePlan(room, active.slice().reverse(), saved);
  assert.equal(restored.stale, false);
  assert.equal(restored.plan.items[0].id, "02");
  assert.equal(restored.plan.items[0].x, 5000);
  const { places, ras } = applyFloorPlan(automatic, room, active, saved);
  assert.deepEqual(places.map(i => [i.x,i.z,i.rotated,i.opposite]), [[-1300,1000,false,true],[2000,100,true,true]]);
  assert.deepEqual(ras, { x:-2750,z:-500,width:2100,depth:400,rotated:true,opposite:false });
});

test("block shelf overlap, RAS obstruction and wall, ceiling and aisle violations", () => {
  const [a, b, ras] = preset(room, active, "parallel").items;
  const conflict = other => problems(room, [a, other]);
  assert.equal(conflict({ ...b, x:b.x-1 }).size, 2);
  assert.match(conflict({ ...b, x:a.x }).get(a.id), /Chồng/);
  assert.match(conflict({ ...ras, width:350,x:3000,z:a.z }).get(RAS), /lối đi/);
  assert.match(problems(room,[{ ...a,x:574 }]).get(a.id), /30 cm/);
  assert.match(problems(room,[{ ...a,z:1449 }]).get(a.id), /50 cm/);
  assert.match(problems(room,[{ ...a,x:4526 }]).get(a.id), /120 cm/);
  assert.match(problems({ ...room,height:1749 },[a]).get(a.id), /trần/);
  assert.equal(problems(room,[{ ...ras,z:100 }]).size,1);
});

test("other areas, inactive and unconfigured rows never enter the saved plan", () => {
  const data = [...rows,{ ...row,farmingAreaId:"b" },{ ...row,isActive:false },{ ...row,columnCount:null }];
  assert.deepEqual(activeRacks(data,"a"),active);
  const plan = preset(room, [], "horizontal");
  const empty = planRacks([], "b", room.width, room.depth, room.height);
  assert.equal(applyFloorPlan(empty,room,[]),empty);
  assert.ok(applyFloorPlan(empty,room,[],serializePlan(plan)).ras);
});

test("invalid placements and changed inventory fall back to safe rack packing", () => {
  const valid = serializePlan(preset(room, active, "parallel"));
  for (const invalid of [
    {}, { ...valid, version:2 }, { ...valid, items:[null] },
    { ...valid, items:[...valid.items,valid.items[0]] },
    ...[{x:1}, {angle:45}, {x:"2"}, {id:"other"}].map(mod => ({...valid, items:[{...valid.items[0], ...mod}, ...valid.items.slice(1)]})),
  ]) {
    const result = applyFloorPlan(automatic, room, active, invalid);
    assert.equal(result.layoutWarning, "stale");
    assert.equal(result.places, automatic.places);
    assert.equal(result.ras, undefined);
  }
  const resized = activeRacks([{ ...rows[0],columnCount:12 },rows[1]],"a");
  assert.equal(applyFloorPlan(automatic,room,resized,valid).layoutWarning,"stale");
  assert.equal(applyFloorPlan(automatic,{ ...room,depth:3100 },active).layoutWarning,"space");
});
