import test from "node:test";
import assert from "node:assert/strict";
import {rawDiagnostic} from "../src/pages/waterBench/sensorDiagnosticModel.js";
const sample={schema:1,source:"slave_adc1",quality:"uncalibrated_diagnostic",calibrated:false,
 fresh:true,ageMs:100,ph:null,tdsPpm:null,temperatureC:null,phPinMv:1385,tdsPinMv:54,rtdRaw:27600,rtdFault:0};
test("raw snapshot expires including transport delay",()=>{
 assert.equal(rawDiagnostic(sample,100).remaining,4800);
 assert.equal(rawDiagnostic(sample,4899).remaining,1);
 assert.equal(rawDiagnostic(sample,4900),null);
 assert.equal(rawDiagnostic({...sample,ageMs:5000}),null);
 assert.equal(rawDiagnostic({...sample,fresh:false}),null);
 assert.equal(rawDiagnostic({...sample,calibrated:true}),null);
 assert.equal(rawDiagnostic({...sample,temperatureC:758}),null);
 assert.equal(rawDiagnostic({...sample,phPinMv:5000}).phPinMv,null);
});
