import test from "node:test";
import assert from "node:assert/strict";
import { initialManual, changeManual, stepManual } from "../src/pages/waterBench/twin/manualModel.js";
import { devices } from "../src/pages/waterBench/twin/twinModel.js";
import { pins, routeFor } from "../src/pages/waterBench/twin/routing.js";

const toggle=(frame,action)=>changeManual(frame,action,1);
const start=(...actions)=>actions.reduce(toggle,initialManual());
const advance=(frame,n)=>Array.from({length:n}).reduce(s=>stepManual(s,.1),frame);
const volume=({levels:[a,b,c,sump]})=>a+b+c+sump*3;

test("Every simulated pump and valve can be switched independently and has a model target",()=>{
  assert.deepEqual(pins.map(p=>p.id).sort(),Object.keys(devices).sort());
  assert.equal(pins.length,13);
  for(const id of Object.keys(devices)){
    const on=start(id);
    assert.deepEqual(on.channels,[id]);
    assert.deepEqual(on.flows,[id]);
    assert.ok(routeFor(id,on.vial).length>0);
    const off=toggle(advance(on,1),id);
    assert.deepEqual(off.channels,[]);
    assert.deepEqual(off.flows,[]);
    assert.equal(stepManual(off,.1),off);
  }
  assert.deepEqual(start("OUT6","CH8",0),initialManual());
});

test("Changing the OUT2 destination does not retarget a reagent pump",()=>{
  const first=advance(start("OUT1","OUT2","CH6"),10);
  assert.ok(first.levels[0]>.4&&first.levels[2]>.4);
  assert.equal(first.levels[1],.4);
  const second=advance(toggle(first,2),10);
  assert.equal(second.levels[0],first.levels[0]);
  assert.ok(second.levels[1]>.4&&second.levels[2]>first.levels[2]);
  assert.deepEqual(second.flows,["OUT1","OUT2","CH6"]);
  const stopped=toggle(second,"stop");
  assert.deepEqual(stopped.levels,second.levels);
  assert.deepEqual(stopped.flows,[]);
  assert.deepEqual(toggle(stopped,"reset"),initialManual());
});

test("Empty open valves stay open, stop flowing and resume with fresh input",()=>{
  const frame=start("OUT3","OUT4","OUT5");
  const drained=advance(frame,60);
  assert.ok(Math.abs(volume(frame)-volume(drained))<1e-8);
  assert.ok(drained.levels.slice(0,3).every(q=>q<1e-8));
  assert.deepEqual(drained.flows,[]);
  assert.deepEqual(drained.channels,frame.channels);
  const empty=advance(toggle(drained,"OUT7"),130);
  assert.ok(volume(empty)<1e-8);
  assert.deepEqual(empty.flows,[]);
  const resuming=advance(toggle(empty,"CH4"),5);
  assert.deepEqual(resuming.flows.sort(),["CH4","OUT4","OUT7"]);
  assert.ok(volume(resuming)<1e-8);
});

test("Full containers stop accepting liquid until there is capacity",()=>{
  const filled=advance(start("OUT2","CH1","CH2"),90);
  assert.equal(filled.levels[0],1);
  assert.deepEqual(filled.flows,[]);
  const blocked={...toggle(filled,"OUT3"),levels:[1,.3,0,1]};
  const stopped=advance(blocked,10);
  assert.deepEqual(stopped.levels,blocked.levels);
  assert.deepEqual(stopped.flows,[]);
  const free=advance(toggle(stopped,"OUT7"),10);
  assert.ok(free.levels[3]<1);
  assert.deepEqual(free.flows,["OUT2","CH1","CH2","OUT3","OUT7"]);
  assert.ok(free.history.length<=12);
});
