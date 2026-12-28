import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { changeManual, initialManual, stepManual } from "../src/pages/waterBench/twin/manualModel.js";
import { colors, dosing, demoFrame, demoSteps, vialSamples } from "../src/pages/waterBench/twin/twinModel.js";
import { createVial, liquidHeight } from "../src/pages/waterBench/twin/twinVials.js";

const toggle=(frame,id)=>changeManual(frame,id,1);
const run=(frame,n=10)=>Array.from({length:n}).reduce(f=>stepManual(f,.1),frame);
const near=(n,want)=>assert.ok(Math.abs(n-want)<1e-8,n+" != "+want);

test("All seven reagents color only the linked sample, with or without a running water pump",()=>{
  for(const [index,lines] of dosing.entries())for(const n of lines){
    const f=run(toggle(toggle(toggle(initialManual(),(index+1)%3+1),"OUT2"),"CH"+n));
    const samples=vialSamples(f);
    near(f.doses[n-1],.032);
    near(samples[index].level,.467);
    assert.deepEqual(samples[index].drops,[n]);
    assert.notEqual(samples[index].color,colors.water);
    assert.ok(samples.every((s,i)=>i===index||!s.mixed&&s.color===colors.water));
    near(samples[(index+1)%3].level,.435);
    assert.equal(vialSamples(toggle(f,"stop"))[index].color,samples[index].color);
  }
});

test("Draining a mixture preserves its shade, dilution lightens it, and an empty vial clears the pigment",()=>{
  const mixed=toggle(run(toggle(initialManual(),"CH1")),"CH1");
  const before=vialSamples(mixed)[0];
  const partial=run(toggle(mixed,"OUT3"));
  near(partial.doses[0]/partial.levels[0],mixed.doses[0]/mixed.levels[0]);
  assert.equal(vialSamples(partial)[0].color,before.color);
  const dilute=run(toggle(toggle(partial,"OUT3"),"OUT2"));
  assert.notEqual(vialSamples(dilute)[0].color,before.color);
  near(dilute.doses[0],partial.doses[0]);
  const empty=run(partial,50);
  assert.equal(empty.levels[0],0);
  assert.equal(empty.doses[0],0);
  const clean=run(toggle(toggle(empty,"OUT3"),"OUT2"));
  assert.equal(vialSamples(clean)[0].color,colors.water);
  assert.deepEqual(toggle(mixed,"reset"),initialManual());
});

test("A blocked pump cannot add color, including with a full collector",()=>{
  const full=run(toggle(initialManual(),"OUT2"),190);
  const skip=run(toggle(full,"CH2"));
  assert.deepEqual(skip.doses,full.doses);
  assert.deepEqual(vialSamples(skip)[0].drops,[]);
  const locked=run(toggle({...skip,levels:[1,.4,.4,1]},"OUT3"));
  assert.deepEqual(locked.doses,full.doses);
  assert.equal(vialSamples(locked)[0].draining,false);
  const flowing=run(toggle(locked,"OUT7"));
  assert.ok(flowing.doses[1]>0&&flowing.levels[0]<1);
  near(flowing.levels[0],.967);
  assert.ok(run(flowing).doses[1]>flowing.doses[1]);
});

test("Seeking each demo restores fill, dose, drain and neutral water. Live data has no guessed liquid",()=>{
  for(const vial of [1,2,3]){
    const steps=demoSteps(vial);
    const at=t=>vialSamples({...demoFrame(steps,t),vial})[vial-1];
    const end=steps.reduce((sum,s)=>sum+s.seconds,0);
    const drainTime=steps.slice(0,steps.findIndex(s=>s.id==="OUT"+(vial+2))).reduce((a,s)=>a+s.seconds,0);
    const mixed=at(drainTime),draining=at(drainTime+1);
    assert.ok(mixed.mixed&&draining.draining);
    near(draining.level,mixed.level/2);
    assert.equal(draining.color,mixed.color);
    assert.equal(at(end-3).level,0);
    assert.equal(at(end-3).mixed,false);
    const early=at(2.5);
    assert.equal(early.color,colors.water);
    assert.equal(early.sampling,true);
    near(early.level,.125);
  }
  for(const state of ["live","offline","stale","noarea"]){
    const samples=vialSamples({state,vial:1,active:"CH1"});
    assert.ok(samples.every(s=>s.level===null&&!s.mixed&&!s.sampling&&!s.draining&&s.drops.length===0));
  }
});

test("Glass, the 3D liquid and the picking targets share one assembly in both camera views",()=>{
  const parent=new THREE.Group(),targets=[];
  const models=dosing.map((_,i)=>createVial(parent,i,targets));
  assert.equal(new Set(models.map(m=>m.layer)).size,3);
  const samples=vialSamples(run(toggle(initialManual(),"CH2")));
  models.forEach((model,i)=>{
    model.update(samples[i]);
    const {liquid,layer}=model;
    assert.ok(targets.some(m=>m.userData.vial===i+1));
    assert.ok(liquid.layers.isEnabled(0)&&liquid.layers.isEnabled(layer));
    near(liquid.material.uniforms.heightMm.value,liquidHeight*samples[i].level);
    assert.equal("#"+liquid.material.uniforms.tint.value.getHexString(),samples[i].color);
    model.animate(.1);
    near(liquid.material.uniforms.elapsed.value,i===0?.1:0);
    model.update(vialSamples({state:"live"})[i]);
    assert.equal(liquid.visible,false);
  });
});
