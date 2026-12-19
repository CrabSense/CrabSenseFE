import test from "node:test";
import assert from "node:assert/strict";
import { publicFrame, viewerServer } from "../scripts/waterbench-live.mjs";
import { decodeObservation } from "../src/pages/waterBench/twin/twinModel.js";

const expected={masterHardwareId:"000000000001",slaveHardwareId:"000000000002"};
const now=Date.now(), at=new Date(now-200).toISOString();
const raw={...expected,state:"live",master:true,slave:true,connectionId:"0af10170-867e-40ec-8964-b9d6ed872fee",
  bootId:"0123456789abcdef",sentAt:at,physicalFlowMeasured:false,
  reading:{sequence:7,linked:true,local:0,dosing:3,vial:2,observedAt:at,recent:[]}};

test("Local viewer requires the configured station and a recent Kiosk pair",()=>{
  assert.equal(publicFrame(null,true,raw).state,"profile");
  assert.equal(publicFrame(expected,false,raw).state,"network");
  assert.equal(publicFrame(expected,true,null).state,"kiosk");
  assert.equal(publicFrame(expected,true,raw,now+2000).state,"stale");
  for(const changes of [{master:false},{slave:false},{masterHardwareId:"unknown"},{physicalFlowMeasured:true}]){
    const x=publicFrame(expected,true,{...raw,...changes},now);
    assert.equal(x.state,"invalid");
    assert.equal(x.reading,undefined);
  }
  for(const state of ["inspection","disabled","disconnected","boards","signals","handshake"]){
    const view=publicFrame(expected,true,{...raw,state},now);
    assert.equal(view.state,state);
    assert.equal(view.reading,undefined);
  }
});

test("Local telemetry cannot leak IDs, bypass channel validation or refresh a replay",()=>{
  const value=publicFrame(expected,true,{...raw,operator:"private"},now);
  assert.equal(value.masterHardwareId,undefined);
  assert.equal(value.slaveHardwareId,undefined);
  assert.equal(value.operator,undefined);
  const frame=decodeObservation(value,"local",null,200);
  assert.equal(frame.active,"CH3");
  assert.equal(decodeObservation(value,"local",frame,frame.expires).state,"stale");
  const bad={...value,reading:{...value.reading,local:1}};
  assert.equal(decodeObservation(bad,"local",frame,300).state,"invalid");
  const old={...value,reading:{...value.reading,observedAt:new Date(now-3200).toISOString()}};
  assert.equal(decodeObservation(old,"local",null,300).state,"stale");
});

test("Local server only allows same-origin viewer reads",async t=>{
  const server=viewerServer("test",{current:()=>({state:"kiosk"}),clear(){}});
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>server.close());
  const base="http://127.0.0.1:"+server.address().port;
  const headers={"X-WaterBench-Viewer":"1"};
  assert.equal((await fetch(base+"/twin")).status,404);
  assert.equal((await fetch(base+"/twin",{method:"POST",headers})).status,403);
  assert.equal((await fetch(base+"/twin",{headers:{...headers,origin:"https://outside.invalid"}})).status,403);
  assert.equal((await fetch(base+"/api/water-bench/status",{headers})).status,404);
  const answer=await fetch(base+"/twin",{headers});
  assert.equal(answer.headers.get("cache-control"),"no-store");
  assert.deepEqual(await answer.json(),{state:"kiosk"});
});
