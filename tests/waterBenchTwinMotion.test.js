import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createHydraulics } from "../src/pages/waterBench/twin/twinHydraulics.js";
import { hoseSections, pumpMounts } from "../src/pages/waterBench/twin/routing.js";
import { devices } from "../src/pages/waterBench/twin/twinModel.js";

function model() {
  const scene=new THREE.Scene(),trays=Array.from({length:4},()=>new THREE.Group());
  scene.add(...trays);
  const rig=createHydraulics(scene,trays,[.13,.038,-.054,-.146],[]);
  const frame={view:"assembly",playing:true,vial:1};
  const set=props=>rig.update({...frame,...props});
  const line=id=>scene.getObjectByName("Clear fluid lines").getObjectByName(id+" · liquid");
  return {rig,set,line};
}

test("Every channel has separate clear walls and moving liquid inside, including across split trays",()=>{
  const {rig,set,line}=model();
  assert.equal(rig.heads.size,9);
  for(const id of Object.keys(devices)){
    set({active:id});
    const water=line(id);
    const glass=water.parent.children[0];
    assert.ok(glass.material.transparent && !glass.material.depthWrite);
    assert.ok(water.geometry.parameters.radius<glass.geometry.parameters.radius);
    assert.ok(water.visible);
    const offset=water.material.uniforms.travel.value;
    rig.animate(.08);
    assert.ok(water.material.uniforms.travel.value>offset);
    for(const other of Object.keys(devices))if(other!==id)assert.equal(line(other).visible,false);
  }
  const length=line("OUT3").material.uniforms.lengthMm.value;
  set({view:"split",active:"OUT3"});
  assert.ok(line("OUT3").material.uniforms.lengthMm.value>length+88);
  for(const vial of [1,2,3]){
    set({active:"OUT2",vial});
    const path=line("OUT2").geometry.parameters.path;
    assert.equal(path.getPoint(1).x,hoseSections("OUT2",vial)[0].at(-1)[0]);
  }
});

test("Only enabled heads spin, stopped flow cannot create liquid, and pause freezes both",()=>{
  const {rig,set,line}=model();
  for(const id of Object.keys(pumpMounts)){
    const angles=new Map([...rig.heads].map(([key,head])=>[key,head.rotor.rotation.z]));
    set({channels:[id],flows:[]});
    rig.animate(.05);
    for(const [key,head] of rig.heads){
      assert.equal(head.rotor.rotation.z!==angles.get(key),key===id);
      assert.equal(head.core.visible,false);
    }
    assert.equal(line(id).visible,false);
  }
  set({channels:["CH1","OUT2","OUT5"],flows:["CH1","OUT2","OUT5"]});
  assert.ok(rig.animate(.08));
  const head=rig.heads.get("CH1");
  assert.ok(head.core.visible);
  const angle=head.rotor.rotation.z;
  const travel=head.core.material.uniforms.travel.value;
  set({active:"CH1",playing:false});
  assert.equal(rig.animate(.5),false);
  assert.equal(head.rotor.rotation.z,angle);
  assert.equal(head.core.material.uniforms.travel.value,travel);
  set({});
  assert.equal(rig.animate(1),false);
  assert.equal(head.core.visible,false);
  assert.equal(head.rotor.rotation.z,angle);
});

test("Four separate valve cutaways open, close and reverse without jumping",()=>{
  const {rig,set,line}=model();
  assert.deepEqual([...rig.valves.keys()],["OUT3","OUT4","OUT5","OUT7"]);
  const components=[...rig.valves.values(),...rig.heads.values()];
  assert.equal(new Set(components.map(d=>d.layer)).size,13);
  for(const [id,gate] of rig.valves){
    const open={channels:[id],flows:[id]};
    set(open);
    const outlet=line(id).parent.children.at(-1);
    assert.equal(gate.rotor.rotation.z,Math.PI/2);
    assert.equal(outlet.visible,false);
    assert.ok(rig.animate(.28));
    const mid=gate.rotor.rotation.z;
    assert.ok(mid>0 && mid<Math.PI/2);
    set({...open,playing:false});
    assert.equal(rig.animate(1),false);
    assert.equal(gate.rotor.rotation.z,mid);
    set({channels:[],flows:[]});
    assert.equal(gate.rotor.rotation.z,mid);
    assert.ok(rig.animate(.08));
    assert.ok(gate.rotor.rotation.z>mid);
    set(open);
    rig.animate(.65);
    assert.equal(gate.rotor.rotation.z,0);
    assert.ok(gate.core.visible && outlet.visible);
    for(const other of rig.valves.values())if(other!==gate)assert.equal(other.progress,0);
    set({channels:[id],flows:[]});
    assert.equal(gate.progress,1);
    assert.ok(!gate.core.visible && !outlet.visible);
    set({channels:[],flows:[]});
    assert.ok(rig.animate(.25));
    assert.ok(gate.progress>0 && gate.progress<1);
    assert.equal(rig.animate(.62),false);
    assert.equal(gate.rotor.rotation.z,Math.PI/2);
  }
});
