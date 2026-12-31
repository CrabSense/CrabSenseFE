import test from "node:test";
import assert from "node:assert/strict";
import {rawDiagnostic} from "../src/pages/waterBench/sensorDiagnosticModel.js";
const sample={schema:1,source:"slave_adc1",quality:"uncalibrated_diagnostic",calibrated:false,
 fresh:true,ageMs:100,ph:null,tdsPpm:null,temperatureC:null,phPinMv:1385,tdsPinMv:54,rtdRaw:27600,rtdFault:0};
test("one-point field preview requires fresh signals and valid compensation",()=>{
 const data={...sample,schema:2,fieldComparison:{temperatureC:29.9,temperatureStatus:"single_point_unverified",
   ph:7.46,phStatus:"single_point_nominal_slope",tdsPpm:22.6,tdsStatus:"single_point_unverified"}};
 // ASP.NET omits null fields when serializing a production response.
 const wire=JSON.parse(JSON.stringify(data,(_,v)=>v===null?undefined:v));
 assert.equal(rawDiagnostic(wire).field.ph,7.46);
 assert.equal(rawDiagnostic({...wire,temperatureC:99}),null);
 assert.equal(rawDiagnostic(data).field.ph,7.46);
 assert.equal(rawDiagnostic(data).field.tdsPpm,22.6);
 assert.equal(rawDiagnostic({...data,rtdFault:4}).field.temperatureC,null);
 assert.equal(rawDiagnostic({...data,rtdFault:4}).field.tdsPpm,null);
 assert.equal(rawDiagnostic({...data,phPinMv:null}).field.ph,null);
 assert.equal(rawDiagnostic({...data,schema:1}).field,undefined);
 assert.equal(rawDiagnostic(data,4900),null);
});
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
