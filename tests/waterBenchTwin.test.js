import assert from "node:assert/strict";
import test from "node:test";
import {decodeTwin,visibleTwin,demoSteps,demoFrame,devices} from "../src/pages/waterBench/twin/twinModel.js";
import {routeFor} from "../src/pages/waterBench/twin/routing.js";

const station={stationId:"0b2183e1-bc5a-4117-a4c1-4377741d0180",configurationVersion:4};
const at=Date.parse("2026-12-18T09:02:17Z");
const iso=ms=>new Date(at+ms).toISOString();
const envelope={...station,bootId:"0123456789abcdef",connectionId:"07db8fa9-bdda-4587-85d1-48682892c23c",
  physicalFlowMeasured:false,serverTime:iso(0),state:"live",reading:{sequence:4,linked:true,local:0,dosing:3,vial:2,
    observedAt:iso(-900),recent:[{sequence:1,at:iso(-850),local:2,dosing:0,vial:2},{sequence:2,at:iso(-700),local:0,dosing:0,vial:2}]}};
test("Short pulses remain in history, only live channels drive the twin",()=>{
  const data=decodeTwin(envelope,station,null,100,50);
  assert.equal(data.active,"CH3");
  assert.equal(data.history[0].channel,null);
  assert.equal(data.history[1].channel,"OUT2");
  assert.equal(data.expires,2150);
  assert.equal(decodeTwin(envelope,station,data,111).expires,2150);
  assert.equal(visibleTwin(data,2149).active,"CH3");
  assert.deepEqual(visibleTwin(data,2150),{state:"stale"});
  assert.equal(decodeTwin(envelope,station,null,100,2500).state,"stale");
});
test("Wrong scope, stale, out of order, reserved and conflicting channels are not live",()=>{
  const prior=decodeTwin(envelope,station,null,101);
  for(const extra of [{stationId:"x"},{configurationVersion:1},{bootId:""},{connectionId:null},{serverTime:iso(3000)},
    {state:"disconnected"},{physicalFlowMeasured:true}])
    assert.ok(!decodeTwin({...envelope,...extra},station,prior,102).active);
  for(const patch of [{linked:false},{sequence:2},{local:7},{dosing:8},{local:6,dosing:0},{dosing:"2"},{recent:[null]},
    {sequence:5,observedAt:iso(-1000)},{vial:4},{recent:[...envelope.reading.recent].reverse()}])
    assert.ok(!decodeTwin({...envelope,reading:{...envelope.reading,...patch}},station,prior,102).active);
});
test("Correct sample routes and manual steps for all three assays, no guessed destination",()=>{
  const routes=new Set();
  for(let v=1;v<=3;v++){
    const steps=demoSteps(v);
    const active=steps.map(s=>s.id).filter(Boolean);
    assert.deepEqual(active,["OUT2",...[["CH1","CH2"],["CH3","CH4","CH5"],["CH6","CH7"]][v-1],"OUT"+(v+2),"OUT7","OUT3","OUT4","OUT5","OUT7","OUT6","OUT7"]);
    assert.equal(steps.some(s=>s.vi.includes("Thêm bột")),v===2);
    let seconds=0;
    for(const s of steps){
      assert.equal(demoFrame(steps,seconds).active,s.id);
      if(s.id){routes.add(s.id);assert.ok(routeFor(s.id,v).length>=4)}
      seconds+=s.seconds;
    }
  }
  assert.deepEqual([...routes].sort(),Object.keys(devices).sort());
  for(const id of ["OUT2","OUT6"])assert.deepEqual(routeFor(id,0),routeFor(id,1));
});

test("Only the rinse relay group or its remaining drains can be active together",()=>{
  const decode=(local,relayMask,prior)=>decodeTwin({...envelope,reading:{...envelope.reading,local,relayMask,dosing:0,vial:0}},station,prior,100);
  const flush=decode(6,60);
  assert.deepEqual(flush.channels,["OUT3","OUT4","OUT5","OUT6"]);
  assert.deepEqual(decode(4,24).channels,["OUT4","OUT5"]);
  assert.equal(decode(6,32,flush).state,"invalid");
  for(const [local,mask] of [[1,1],[3,60],[6,124],[6,36],[0,28],[3,24],[7,68],[3,4294967324]])
    assert.equal(decode(local,mask).state,"invalid");
  assert.deepEqual(decode(8,128).channels,["OUT8"]);
});
