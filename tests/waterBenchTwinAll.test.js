import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { ALL_VIALS, collectorSample, colors, demoFrame, demoSteps, vialSamples } from "../src/pages/waterBench/twin/twinModel.js";
import { initialManual, changeManual, stepManual } from "../src/pages/waterBench/twin/manualModel.js";
import { hoseSections, xs } from "../src/pages/waterBench/twin/routing.js";
import { createHydraulics } from "../src/pages/waterBench/twin/twinHydraulics.js";

const steps=demoSteps(ALL_VIALS);
const at=(index,fraction=.5)=>{
  const t=steps.slice(0,index).reduce((s,p)=>s+p.seconds,0)+fraction*steps.at(index).seconds;
  return demoFrame(steps,t);
};
const near=(n,want)=>assert.ok(Math.abs(n-want)<1e-8,n+" != "+want);
const toggle=(frame,action)=>changeManual(frame,action,1);
const advance=(frame,n=10)=>Array.from({length:n}).reduce(f=>stepManual(f,.1),frame);

test("The shared cycle runs the correct pumps per round and keeps each vial's own mixture",()=>{
  const fill=at(1);
  assert.deepEqual(fill.channels,["OUT2"]);
  for(const s of vialSamples(fill)){
    near(s.level,.28);
    assert.equal(s.sampling,true);
    assert.equal(s.color,colors.water);
  }
  const first=at(3),second=at(5),third=at(8);
  assert.deepEqual(first.channels,["CH1","CH3","CH6"]);
  assert.deepEqual(second.flows,["CH2","CH4","CH7"]);
  assert.deepEqual(third.flows,["CH5"]);
  assert.deepEqual(vialSamples(first).map(s=>s.drops),[[1],[3],[6]]);
  assert.deepEqual(vialSamples(second).map(s=>s.drops),[[2],[4],[7]]);
  assert.deepEqual(vialSamples(third).map(s=>s.drops),[[],[5],[]]);
  assert.equal(new Set(vialSamples(second).map(s=>s.color)).size,3);
  const before=vialSamples(at(7)),after=vialSamples(at(9));
  for(const i of [0,2])assert.deepEqual(before[i],after[i]);
  assert.notEqual(before[1].color,after[1].color);
  [.70,.77,.70].forEach((want,i)=>near(after[i].level,want));
});

test("Simultaneous drainage and tank discharge conserve all seven dyes when seeking",()=>{
  const half=at(-2);
  assert.deepEqual(half.channels,["OUT3","OUT4","OUT5"]);
  assert.ok(vialSamples(half).every(s=>s.draining));
  near(collectorSample(half).level,2.17/6);
  const full=at(-1,0),empty=at(-1,1);
  near(collectorSample(full).level,2.17/3);
  assert.equal(collectorSample(full).draining,true);
  assert.ok(full.levels.every(level=>level===0));
  assert.equal(collectorSample(empty).level,0);
  for(let i=0;i<7;i++){
    near(half.doses[i],.035);
    near(half.tankDoses[i],.035);
    near(full.tankDoses[i],.07);
    near(empty.tankDoses[i],0);
  }
  assert.deepEqual(at(-2),half);
  assert.ok(at(1).tankDoses.every(x=>x===0));
});

test("Manual OUT2 divides its flow among all three branches and stops independently at capacity",()=>{
  const start=toggle(initialManual(ALL_VIALS),"OUT2");
  const filled=advance(start);
  filled.levels.slice(0,3).forEach(level=>near(level,.435));
  const partial=advance({...start,levels:[1,.4,.4,.25]});
  assert.deepEqual(vialSamples(partial).map(s=>s.sampling),[false,true,true]);
  const full=advance(partial,210);
  assert.deepEqual(full.flows,[]);
  const drained=advance(toggle(full,"OUT4"));
  assert.deepEqual(vialSamples(drained).map(s=>s.sampling),[false,true,false]);
  const single=advance(toggle(filled,2));
  near(single.levels[1],.54);
  near(single.levels[0],.435);
  near(single.levels[2],.435);
});

test("Group switches complete a partial selection and leave other controls untouched",()=>{
  let f=[ALL_VIALS,"CH3","CH5","dose-1","dose-2"].reduce(toggle,initialManual());
  assert.deepEqual([...f.channels].sort(),["CH1","CH2","CH3","CH4","CH5","CH6","CH7"]);
  f=advance(f);
  assert.ok(f.doses.every(n=>n>0));
  f=["dose-1","dose-2","OUT4","drain-all"].reduce(toggle,f);
  assert.deepEqual(f.channels,["CH5","OUT3","OUT4","OUT5"]);
  assert.equal(collectorSample(f).draining,false);
  const closed=toggle(toggle(f,"OUT7"),"drain-all");
  assert.deepEqual(closed.channels,["CH5","OUT7"]);
  assert.deepEqual(toggle(closed,"stop").flows,[]);
  assert.deepEqual(toggle(closed,"reset"),initialManual());
});

test("The three OUT2 hose branches and simultaneous pump rotors follow the model in 3D",()=>{
  const [trunk,...branches]=hoseSections("OUT2",ALL_VIALS);
  assert.deepEqual(branches.map(b=>b.at(-1)[0]),xs);
  branches.forEach(b=>assert.deepEqual(b[0],trunk.at(-1)));
  const scene=new THREE.Scene(),trays=Array.from({length:4},()=>new THREE.Group());
  scene.add(...trays);
  const rig=createHydraulics(scene,trays,[.13,.038,-.054,-.146],[]);
  const update=frame=>rig.update({view:"assembly",playing:true,...frame,samples:vialSamples(frame)});
  const water=()=>scene.getObjectByName("Clear fluid lines").getObjectsByProperty("name","OUT2 · liquid");
  update(toggle({...initialManual(ALL_VIALS),levels:[.4,1,.4,.25]},"OUT2"));
  assert.deepEqual(water().map(m=>m.visible),[true,true,false,true]);
  const first=at(3);
  update(first);
  const before=new Map([...rig.heads].map(([id,m])=>[id,m.rotor.rotation.z]));
  rig.animate(.1);
  for(const [id,head] of rig.heads)assert.equal(head.rotor.rotation.z!==before.get(id),first.channels.includes(id));
  update(toggle(initialManual(),"OUT2"));
  assert.deepEqual(water().map(m=>m.visible),[true]);
});
