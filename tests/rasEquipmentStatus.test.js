import test from "node:test";
import assert from "node:assert/strict";
import { expireReadings, groupSignal, initialReadings, readEquipmentStatus, readPowerSupply } from "../src/pages/simulation/ras/equipmentStatus.js";
import { applyMachineStates, branchState, pipeFlow, pipeMoving } from "../src/pages/simulation/ras/controllerMotion.js";
import { initialState, tick, WASH_SECONDS } from "../src/pages/simulation/ras/original/simulation.mjs";
import { boxSurface, MENISCUS } from "../src/pages/simulation/ras/original/levels.mjs";
import { rackSlots } from "../src/pages/simulation/ras/original/layout.mjs";
import { commandPayload, controlGroups, controlState } from "../src/pages/simulation/ras/equipmentControls.js";
import { readDiagram } from "../src/pages/simulation/ras/diagram.js";

const machines = ["SOURCE_PUMP", "SETTLING_PUMP", "AERATION", "SKIMMER", "DRUM", "DRUM"].map((controllerGroup, id) => ({
  id, controllerGroup, controllerDeviceId: "shared", observationPortId: "out-" + controllerGroup,
  observationConfigVersion: 7,
}));
const scope = { areaId: "area-A", waterSystemId: "loop-A" };
const diagram = { ...scope, nodes: [{ equipment: machines }] };
const report = (states = {}) => ({
  ...scope,
  equipment: machines.map(m => ({
    equipmentId: m.id, controllerDeviceId: m.controllerDeviceId, portId: m.observationPortId,
    configVersion: m.observationConfigVersion, state: states[m.controllerGroup] ?? "off", validForMs: 5000,
  })),
});
const readings = states => readEquipmentStatus(diagram, report(states), 100, 150);

test("The five commands are explicit, scoped and use one port for both parts of the Drum", () => {
  const live = { ...diagram, hardwareControlDisabled: false };
  const groups = controlGroups(live, false);
  assert.equal(groups.length, 5);
  const drum = groups.find(g => g.drum);
  assert.equal(drum.members.length, 2);
  const data = report({DRUM:"on"});
  for (const row of data.equipment) Object.assign(row, {control:"ready", channel: Math.min(row.equipmentId + 1, 5)});
  const values = readEquipmentStatus(live, data, 100, 150);
  assert.equal(controlState(live, drum, values, 150).action, "off");
  assert.equal(controlState(live, groups[0], values, 150).action, "on");
  assert.deepEqual(commandPayload(live, drum.machine, "off", "uuid"), {
    command:"off", requestId:"uuid", controllerDeviceId:"shared", waterSystemId:"loop-A",
    portId:"out-DRUM", configVersion:7,
  });
  assert.equal(controlState(diagram, drum, values, 150).action, undefined);
  assert.equal(controlState(live, drum, values, 5100).action, undefined);
  values.get(5).state = "off";
  assert.equal(controlState(live, drum, values, 150).state, "config_changed");
});

test("Monitoring permission and a pending acknowledgement never enable controls", () => {
  const live = { ...diagram, hardwareControlDisabled: false };
  const [pump] = controlGroups(live, true);
  const values = readings({SOURCE_PUMP:"on"});
  const row = values.get(pump.machine.id);
  row.channel = 1;
  for (const control of [null, "locked", "unbound", "auto", "unverified", "busy", "unavailable"]) {
    row.control = control;
    assert.equal(controlState(live, pump, values, 200).action, undefined);
  }
  row.control = "ready";
  row.lastCommand = {status:"awaiting_report", target:"off"};
  assert.equal(controlState(live, pump, values, 200).action, undefined);
  assert.equal(row.state, "on");
  assert.equal(controlState(live, pump, null, 200).state, "unlinked");
});

test("Standalone simulation stays active, mapped outputs wait for explicit reports", () => {
  const standalone = { nodes: [{ equipment: [{ controllerGroup: "SOURCE_PUMP" }] }] };
  assert.equal(initialReadings(standalone), null);
  const s = initialState();
  applyMachineStates(s, machines, null);
  assert.ok(s.pump && s.liftPump && s.scheduled);
  const pending = initialReadings(diagram);
  assert.equal(pending.get(0).state, "waiting");
  applyMachineStates(s, machines, pending);
  assert.ok(!s.pump && !s.liftPump && !s.air && !s.skimmer && !s.drumOn);
  const partial = initialReadings({ nodes: [{ equipment: [
    { ...machines[0], observationPortId: null }, { ...machines[1], controllerDeviceId: null },
  ] }] });
  assert.equal(partial.get(0).state, "unmapped");
  assert.equal(partial.get(1).state, "unlinked");
});

test("The 3D diagram retains its controller so AC301 can animate unassigned devices", () => {
  const unassigned = machines.map((item, index) => ({ ...item,
    observationPortId: index === 0 ? item.observationPortId : null }));
  const liveDiagram = readDiagram({ ...scope, controllerDeviceId: "shared",
    nodes: [{ id: "node-1", equipment: unassigned }], flows: [] }, scope.areaId);
  assert.equal(liveDiagram.controllerDeviceId, "shared");
  const now = Date.parse("2026-12-29T14:30:00Z");
  const sensors = ["v", "a", "w"].map((kind, index) => ({
    sensorCode: `meter_${kind}_sim011`, deviceId: "shared", isActive: true,
    latestValue: [231.7, 1.2, 274][index], latestMeasuredAt: new Date(now - 1000).toISOString(),
  }));
  const values = (rows) => readEquipmentStatus(liveDiagram, {
    ...scope, equipment: [{ ...report().equipment[0], state: "off" }],
  }, 100, 150, readPowerSupply(rows, "shared"));
  const powered = values(sensors);
  assert.equal(groupSignal([unassigned[0]], powered), "off", "SSR off overrides available power");
  for (const item of unassigned.slice(1)) assert.equal(powered.get(item.id).state, "supply_on");
  const state = initialState();
  applyMachineStates(state, unassigned, powered);
  assert.equal(state.pump, false);
  assert.equal(state.liftPump, true);
  assert.equal(state.air, true);
  assert.equal(state.skimmer, true);
  assert.equal(state.drumOn, true);
  assert.equal(groupSignal(unassigned.slice(4), powered), "on");
  tick(state, 1);
  assert.ok(state.airTime > 0, "aerator bubbles advance");
  assert.ok(state.rotation > 0 && state.washLeft > 0, "Drum rotor and spray advance");
  for (let index = 0; index < 3; index++) {
    const zero = sensors.map((row, i) => i === index ? { ...row, latestValue: 0 } : row);
    const stopped = values(zero);
    assert.equal(stopped.get(1).state, "supply_off");
    applyMachineStates(state, unassigned, stopped);
    assert.equal(state.liftPump, false);
    assert.equal(state.air, false);
    assert.equal(state.skimmer, false);
    assert.equal(state.drumOn, false);
  }
  for (const invalid of [sensors.slice(0, 2),
    sensors.map(row => ({ ...row, deviceId: "other" })),
    sensors.map(row => ({ ...row, latestValue: "invalid" }))]) {
    assert.equal(values(invalid).get(1).state, "supply_unknown");
  }
  assert.equal(values(sensors.map(row => ({ ...row,
    latestMeasuredAt: new Date(now - 3600000).toISOString() }))).get(1).state, "supply_on");
});

test("Only a current report for the selected area, loop, board, port and version is accepted", () => {
  const data = report({ SOURCE_PUMP: "on" });
  for (const wrong of [null, { ...data, areaId: "area-B" }, { ...data, waterSystemId: "loop-B" }]) {
    assert.equal(readEquipmentStatus(diagram, wrong, 0, 1).get(0).state, "disconnected");
  }
  for (const mismatch of [{controllerDeviceId: "other"}, {portId: "out-2"}, {configVersion: 8}]) {
    const changed = { ...data, equipment: [{ ...data.equipment[0], ...mismatch }] };
    assert.equal(readEquipmentStatus(diagram, changed, 0, 1).get(0).state, "config_changed");
  }
  const live = readEquipmentStatus(diagram, data, 100, 5099);
  assert.equal(live.get(0).state, "on");
  assert.equal(live.get(1).state, "off");
  assert.equal(expireReadings(live, 5100).get(0).state, "stale");
  assert.equal(readEquipmentStatus(diagram, data, 100, 5200).get(1).state, "stale");
  assert.equal(groupSignal([machines[0]], readings({SOURCE_PUMP: "offline"})), "unknown");
});

test("Each pump can run alone, air and foam stop independently and tank water stays bounded", () => {
  const s = initialState();
  s.loop = true;
  const total = () => [...Object.values(s.storage.volumes), ...s.storage.boxes].reduce((a, b) => a + b, 0);
  const water = total();
  applyMachineStates(s, machines, readings({ SOURCE_PUMP: "on", AERATION: "on" }));
  tick(s, 1);
  assert.ok(s.motion > 0 && s.airTime > 0 && s.foam === 0);
  assert.equal(s.liftMotorMotion, 0);
  assert.equal(s.storage.transfer, 0);
  assert.equal(pipeMoving(s, "SOURCE_TANK", {}), true);
  assert.equal(pipeMoving(s, "SETTLING_TANK", {}), false);
  tick(s, 15);
  const { motion, airTime } = s;
  applyMachineStates(s, machines, readings({ SETTLING_PUMP: "on", SKIMMER: "on", AERATION: "stale" }));
  tick(s, 15);
  assert.ok(s.liftMotorMotion > 0 && s.skimmerTime > 0 && s.foam > 0);
  assert.equal(s.motion, motion);
  assert.equal(s.airTime, airTime);
  assert.equal(pipeMoving(s, "SOURCE_TANK", {}), false);
  assert.equal(pipeMoving(s, "SETTLING_TANK", {}), true);
  assert.ok(Object.values(s.storage.levels).every(level => level >= -1e-8 && level <= 100 + 1e-8));
  assert.ok(Math.abs(total() - water) < 1e-6);
});

test("One Drum signal drives rotation and spray until off, with no autonomous restart", () => {
  const s = initialState();
  const on = readings({ DRUM: "on" });
  applyMachineStates(s, machines, on);
  tick(s, 0.5);
  applyMachineStates(s, machines, on);
  assert.equal(s.washes, 1);
  assert.ok(s.washLeft < WASH_SECONDS);
  tick(s, WASH_SECONDS);
  assert.ok(s.washLeft > 0 && s.rotation > 0);
  assert.equal(pipeMoving(s, "FILTER", {kind: "waste"}), true);
  const rotation = s.rotation;
  applyMachineStates(s, machines, readings());
  assert.ok(s.effluent.pulses.at(-1).duration < WASH_SECONDS);
  assert.equal(pipeMoving(s, "FILTER", {kind: "waste"}), false);
  tick(s, s.interval + 5);
  assert.equal(s.washLeft, 0);
  assert.equal(s.rotation, rotation);
});

const branches = ["SOURCE_TANK", "CULTURE", "FILTER", "BIOFILTER", "SKIMMER", "SETTLING_TANK", "CORAL_TANK"];
const status = s => branches.map((from, i) => branchState(s, from, branches[(i + 1) % branches.length]));
const allOn = Object.fromEntries(machines.map(m => [m.controllerGroup, "on"]));

test("Every combination of five monitored outputs drives only its own effects, even with reduced motion", () => {
  const s = initialState();
  s.loop = true;
  const keys = Object.keys(allOn);
  for (let mask = 0; mask < 32; mask++) {
    const on = n => Boolean(mask & 1 << n);
    const values = Object.fromEntries(keys.map((key, i) => [key, on(i) ? "on" : "off"]));
    applyMachineStates(s, machines, readings(values));
    for (const advance of [0, 0.2]) {
      tick(s, advance);
      const feed = on(0) ? "flowing" : "stopped";
      const recovery = on(1) ? "flowing" : "stopped";
      assert.deepEqual(status(s), [feed,feed,feed,feed,on(3) ? (on(0) ? "both" : "dc9") :
        (on(0) ? "bypass" : "stopped"),recovery,recovery], "mask " + mask);
      assert.equal(s.airLift > 0, on(2));
      assert.equal(s.foam > 0, on(3));
      assert.equal(s.washLeft > 0, on(4));
    }
  }
  const offline = readEquipmentStatus(diagram, null, 300, 301);
  applyMachineStates(s, machines, offline);
  assert.deepEqual(status(s), Array(7).fill("unknown"));
  assert.equal(branchState(s, "FILTER", "WASTE_PIT"), "unknown");
  for (const key of ["treatment","bioLink","dc9","bottomLink","transfer","recovery"]) assert.equal(s.storage[key], 0);
  assert.equal(s.effluent.pulses.length, 0);
  applyMachineStates(s, machines, readings(allOn));
  assert.equal(branchState(s, "FILTER", "WASTE_PIT"), "washing");
  assert.equal(branchState(s, "FILTER", "BIOFILTER"), "flowing");
});

test("Two independent 1–5 previews preserve phase and never override power or stale telemetry", () => {
  const s = initialState();
  s.loop = true;
  for (let source = 1; source <= 5; source++) for (let lift = 1; lift <= 5; lift++) {
    const steps = { SOURCE_PUMP:source, SETTLING_PUMP:lift };
    const phase = [s.motion,s.liftMotion];
    applyMachineStates(s, machines, readings(allOn), steps);
    assert.equal(pipeFlow(s,"SOURCE_TANK",{})[0], 1200 * source);
    assert.equal(pipeFlow(s,"SETTLING_TANK",{})[0], 1200 * lift);
    assert.deepEqual([s.motion,s.liftMotion],phase);
    tick(s, .1);
    assert.ok(Math.abs(s.motion-phase[0]-source*.02) < 1e-9);
    assert.ok(Math.abs(s.liftMotion-phase[1]-lift*.02) < 1e-9);
  }
  applyMachineStates(s, machines, readings({SOURCE_PUMP:"stale"}), {SOURCE_PUMP:5,SETTLING_PUMP:5});
  assert.equal(pipeFlow(s,"SOURCE_TANK",{})[0],0);
  assert.equal(pipeFlow(s,"SETTLING_TANK",{})[0],0);
  const demo = initialState();
  demo.loop = true;
  applyMachineStates(demo, machines, null, {SOURCE_PUMP:1,SETTLING_PUMP:5});
  assert.equal(demo.controllerMode,undefined);
  assert.equal(demo.storage.transfer,6000);
  assert.equal(demo.storage.treatment,1200);
});

test("A slower return pump keeps nine fitted boxes below the nozzles without losing water", () => {
  const s = initialState(6);
  s.loop = true;
  const active = s.storage.boxes.map((_,i) => i % 2 === 0);
  s.storage.taps = { counts:[3,3,3], active };
  for (const [i,enabled] of active.entries()) if (!enabled) s.storage.boxes[i]=0;
  const volume = () => [...s.storage.boxes, ...Object.values(s.storage.volumes)].reduce((a,b)=>a+b,0);
  const start = volume();
  const limit = rackSlots[0].pipeY - rackSlots[0].pipeRadiusY;
  applyMachineStates(s, machines, readings(allOn), { SOURCE_PUMP:5, SETTLING_PUMP:1 });
  for (let minute=0;minute<15;minute++) {
    tick(s,60);
    for (const [i,enabled] of active.entries()) {
      if (enabled) assert.ok(boxSurface(s,i)+MENISCUS<=limit+1e-9);
      else assert.equal(s.storage.boxes[i],0);
    }
    assert.ok(Math.abs(volume()-start)<1e-6);
  }
  assert.ok(s.sediment.grains.every(g=>active[g.box] && Number.isFinite(g.u)));
  assert.ok(pipeMoving(s,"SOURCE_TANK",{}));
  assert.ok(pipeMoving(s,"SETTLING_TANK",{}));
});

test("A missing link interrupts the affected circuit even if the other pump is active", () => {
  const s = initialState();
  s.paths = {clean:false};
  applyMachineStates(s, machines, readings(allOn));
  tick(s, 1);
  assert.deepEqual(status(s), ["flowing","flowing","stopped","stopped","dc9","flowing","flowing"]);
  s.paths = {feed:false,settling:false,lift:false};
  applyMachineStates(s, machines, readings(allOn));
  assert.deepEqual(status(s), Array(7).fill("stopped"));
  assert.equal(s.foam, 1);
});

test("Drum needs a consistent shared signal and normal runoff differs from a lost report", () => {
  const s = initialState();
  applyMachineStates(s, machines, readings({DRUM:"on"}));
  applyMachineStates(s, machines, readings());
  assert.equal(branchState(s,"FILTER","WASTE_PIT"),"stopped");
  applyMachineStates(s, machines, readings({DRUM:"on"}));
  tick(s, 2);
  applyMachineStates(s, machines, readings());
  assert.equal(branchState(s,"FILTER","WASTE_PIT"),"draining");
  tick(s, 15);
  assert.equal(branchState(s,"FILTER","WASTE_PIT"),"stopped");
  const conflict=readings({DRUM:"on"});
  conflict.get(5).state="off";
  applyMachineStates(s,machines,conflict);
  assert.equal(s.washLeft,0);
  assert.equal(branchState(s,"FILTER","WASTE_PIT"),"unknown");
});
