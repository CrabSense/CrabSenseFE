import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { initialManual, changeManual, stepManual } from "../src/pages/waterBench/twin/manualModel.js";
import { collectorSample, demoFrame, demoSteps, sumpCapacity, vialSamples } from "../src/pages/waterBench/twin/twinModel.js";
import { createCollector, tankHeight } from "../src/pages/waterBench/twin/twinTank.js";
import { createHydraulics } from "../src/pages/waterBench/twin/twinHydraulics.js";
import { collectorLayer, inlets, vialDrains } from "../src/pages/waterBench/twin/routing.js";

const toggle=(frame,id)=>changeManual(frame,id,1);
const start=(...ids)=>ids.reduce(toggle,initialManual());
const run=(frame,count=10)=>Array.from({length:count}).reduce(f=>stepManual(f,.1),frame);
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+" != "+expected);

test("Each outlet feeds the same tank once, holds after closing and stops when dry",()=>{
  for(const [i,id] of vialDrains.entries()){
    const first=run(start(id));
    near(first.levels[i],.30);
    near(collectorSample(first).level,.25+.1/sumpCapacity);
    assert.deepEqual(vialSamples(first).map(s=>s.draining),vialDrains.map(x=>x===id));
    const held=toggle(first,id);
    assert.deepEqual(run(held).levels,held.levels);
    const finished=run(toggle(held,id),45);
    assert.equal(finished.levels[i],0);
    near(finished.levels[3],.25+.4/sumpCapacity);
    assert.deepEqual(finished.flows,[]);
  }
});

test("Concurrent inflow and OUT7 preserve the volume balance and empty the tank without negative levels",()=>{
  const received=run(start(...vialDrains));
  near(received.levels[3],.35);
  const together=run(toggle(received,"OUT7"));
  near(together.levels[3],.35+(.30-.18)/sumpCapacity);
  const onlyDrain=run(together,25);
  assert.deepEqual(onlyDrain.flows,["OUT7"]);
  const empty=run(onlyDrain,125);
  assert.equal(collectorSample(empty).level,0);
  assert.equal(collectorSample(empty).draining,false);
  assert.deepEqual(empty.flows,[]);
});

test("Collected pigment is conserved, diluted by incoming water and removed by OUT7",()=>{
  const dosed=toggle(run(start("CH1")),"CH1");
  const transferred=run(toggle(dosed,"OUT3"));
  near(transferred.doses[0]+transferred.tankDoses[0],dosed.doses[0]);
  const stopped=toggle(transferred,"OUT3");
  const before=collectorSample(stopped);
  assert.notEqual(before.color,collectorSample(initialManual()).color);
  const dilute=run(toggle(stopped,"OUT4"));
  assert.notEqual(collectorSample(dilute).color,before.color);
  const drain=run(toggle(stopped,"OUT7"));
  near(drain.tankDoses[0]/drain.levels[3],stopped.tankDoses[0]/stopped.levels[3]);
  assert.ok(run(drain,80).tankDoses.every(n=>n===0));
  assert.deepEqual(toggle(drain,"reset"),initialManual());
});

test("Each demo reconstructs received water on seek and there are no invented live levels",()=>{
  for(const vial of [1,2,3]){
    const steps=demoSteps(vial);
    const end=steps.reduce((n,step)=>n+step.seconds,0);
    const at=seconds=>collectorSample({...demoFrame(steps,seconds),vial});
    const full=at(end-4);
    near(full.level,steps.at(-2).from/sumpCapacity);
    assert.ok(full.draining);
    near(at(end-2).level,full.level/2);
    near(at(end).level,0);
    near(at(end-6).level,full.level/2);
    assert.equal(at(end-6).draining,false);
    assert.equal(at(0).level,0);
  }
  for(const state of ["live","stale","offline","noarea"]){
    const tank=collectorSample({state,active:"OUT7"});
    assert.equal(tank.level,null);
    assert.equal(tank.draining,false);
  }
});

test("The tank camera shares the visible valves, hoses and three independent jets with the assembly",()=>{
  const scene=new THREE.Scene(),trays=Array.from({length:4},()=>new THREE.Group());
  scene.add(...trays);
  const targets=[];
  const rig=createHydraulics(scene,trays,[.13,.038,-.054,-.146],targets);
  const tank=createCollector(trays[2],new THREE.Group(),targets);
  function render(frame,dt){
    const props={view:"tank",playing:true,...frame,tank:collectorSample(frame),samples:vialSamples(frame)};
    rig.update(props);
    rig.animate(dt);
    tank.update(props.tank,props.samples);
    tank.animate(dt,props.tank,props.samples,rig.valves);
  }
  const flowing=run(start("OUT3","OUT5"));
  render(flowing,0);
  assert.ok(tank.jets.every(m=>!m.visible));
  render(flowing,.65);
  const h=tankHeight*flowing.levels[3];
  near(tank.water.material.uniforms.heightMm.value,h);
  assert.deepEqual(tank.jets.map(m=>m.visible),[true,false,true]);
  for(const [i,jet] of tank.jets.entries()){
    near(jet.position.y+jet.scale.y,inlets[i][2]+453);
    near(jet.position.y,h-.25);
    assert.ok(jet.layers.isEnabled(collectorLayer)&&jet.layers.isEnabled(0));
    assert.ok(rig.valves.get(vialDrains[i]).core.layers.isEnabled(collectorLayer));
    assert.ok(scene.getObjectByName(vialDrains[i]+" · liquid").layers.isEnabled(collectorLayer));
  }
  assert.ok(targets.some(m=>m.userData.collector));
  const full=run({...flowing,levels:[.3,.4,.3,1]});
  render(full,.65);
  assert.ok(tank.jets.every(m=>!m.visible));
  render(start("OUT7"),.65);
  assert.equal(tank.water.material.uniforms.outflow.value,1);
  render(run(start("OUT7"),80),.65);
  assert.equal(tank.water.visible,false);
  assert.equal(tank.water.material.uniforms.outflow.value,0);
});
