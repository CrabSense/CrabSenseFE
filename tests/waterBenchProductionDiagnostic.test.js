import test from "node:test";
import assert from "node:assert/strict";
import {productionDiagnostic} from "../src/pages/waterBench/sensorDiagnosticModel.js";

const now=Date.parse("2026-12-07T06:35:00Z");
const iso=offset=>new Date(now+offset).toISOString();
const fixture=()=>({stale:false,receivedAt:iso(-100),observedAt:iso(-200),
 status:{enabled:true,identified:true,remoteControlEnabled:true,slave:{role:"slave",hardwareId:"9c00d290a994"},
 telemetryReceivedAt:iso(-300),telemetry:{link:"1",slave_gpio1_v:"0.0110",slave_gpio2_v:"0.3680",temp_c:"27.80"}}});

test("production telemetry converts reported pin voltage and preserves missing RTD data",()=>{
 assert.deepEqual(productionDiagnostic(fixture(),now),{remaining:4700,phPinMv:11,tdsPinMv:368,rtdRaw:null,rtdFault:null,temperatureC:27.8,source:"production"});
});
test("old telemetry cannot be refreshed by a new control envelope",()=>{
 const c=fixture();c.status.telemetryReceivedAt=iso(-5000);assert.equal(productionDiagnostic(c,now),null);
});
test("disconnected, disabled, unidentified and stale observations are hidden",()=>{
 for(const [k,v] of [["identified",false],["enabled",false],["remoteControlEnabled",false]]){
  const c=fixture();c.status[k]=v;assert.equal(productionDiagnostic(c,now),null);
 }
 const c=fixture();c.status.telemetry.link="0";assert.equal(productionDiagnostic(c,now),null);
 assert.equal(productionDiagnostic({...fixture(),stale:true},now),null);
});
test("invalid values are not converted into measurements",()=>{
 const c=fixture();Object.assign(c.status.telemetry,{slave_gpio1_v:"",slave_gpio2_v:"3.5",temp_c:"INVALID"});
 assert.equal(productionDiagnostic(c,now),null);
 c.status.telemetry.slave_gpio2_v="0.3680";
 const d=productionDiagnostic(c,now);assert.equal(d.phPinMv,null);assert.equal(d.temperatureC,null);assert.equal(d.tdsPinMv,368);
});
test("future timestamps and mismatched role are rejected",()=>{
 const c=fixture();c.status.telemetryReceivedAt=iso(501);assert.equal(productionDiagnostic(c,now),null);
 const d=fixture();d.status.slave.role="master";assert.equal(productionDiagnostic(d,now),null);
});
