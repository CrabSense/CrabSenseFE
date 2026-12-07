import test from "node:test";
import assert from "node:assert/strict";
import {doseEstimate,sampleEstimate,tubeEstimate,pumpTimingLimits} from "../src/pages/waterBench/pumpTimingModel.js";

const dose={drops:5,dropUl:50,flowMlMin:50};
const sample={volumeMl:5,minFlowLMin:1.5,maxFlowLMin:2};
const tube={innerDiameterMm:2.5,lengthCm:5,flowMlMin:50};
const throwsCode=(fn,code)=>assert.throws(fn,error=>error instanceof RangeError&&error.message===code);

test("nominal five and seven drops preserve volume units and produce 300/420 ms",()=>{
 const five=doseEstimate(dose),seven=doseEstimate({...dose,drops:7});
 assert.equal(five.volumeUl,250);assert.equal(five.volumeMl,0.25);assert.equal(five.durationMs,300);
 assert.equal(seven.volumeUl,350);assert.equal(seven.volumeMl,0.35);assert.equal(seven.durationMs,420);
 assert.equal(five.belowCalibrationMin,false);assert.equal(seven.abovePulseMax,false);
});

test("changed drop assumption reports sub-250 ms timing without increasing the dose",()=>{
 const result=doseEstimate({...dose,dropUl:40});
 assert.equal(result.volumeUl,200);assert.equal(result.durationMs,240);assert.equal(result.belowCalibrationMin,true);
 assert.equal(result.belowMillisecondResolution,false);
});

test("5 mL at 1.5–2 L/min produces the fast-to-slow range 150–200 ms",()=>{
 assert.deepEqual(sampleEstimate(sample),{minDurationMs:150,maxDurationMs:200,
  belowMillisecondResolution:false,belowCalibrationMin:true,abovePulseMax:false});
 assert.equal(sampleEstimate({...sample,minFlowLMin:2,maxFlowLMin:2}).maxDurationMs,150);
 throwsCode(()=>sampleEstimate({...sample,minFlowLMin:2.001}),"invalid_flow_range");
});

test("tube geometry uses inner mm and length cm; timing uses unrounded µL",()=>{
 for(const [innerDiameterMm,lengthCm,volumeUl,durationMs] of [
  [2.5,5,245.4369260617026,295],
  [2.5,50,2454.369260617026,2945],
  [3,100,7068.583470577035,8482],
  [3,1000,70685.83470577035,84823]
 ]){
  const result=tubeEstimate({innerDiameterMm,lengthCm,flowMlMin:50});
  assert.ok(Math.abs(result.volumeUl-volumeUl)<1e-8);
  assert.equal(result.volumeMl,result.volumeUl/1000);assert.equal(result.durationMs,durationMs);
 }
 // Rounding 245.4369 µL to 245 before timing would incorrectly produce 294 ms.
 assert.equal(tubeEstimate(tube).durationMs,295);
});

test("priming above 60 seconds is reported without a cap, splitting or profile fields",()=>{
 const result=tubeEstimate({innerDiameterMm:3,lengthCm:1000,flowMlMin:50});
 assert.equal(result.durationMs,84823);assert.equal(result.exceedsPrimeLimit,true);assert.equal(result.abovePulseMax,true);
 assert.equal("values" in result,false);assert.equal("commands" in result,false);assert.equal("pulses" in result,false);
 const input=Object.freeze({...dose});doseEstimate(input);assert.deepEqual(input,dose);
 assert.equal(doseEstimate({...dose,flowMlMin:1}).durationMs,15000);
});

test("blank, zero, negative, non-finite and huge inputs never become estimates",()=>{
 for(const bad of ["", " ",null,undefined,0,-1,NaN,Infinity,-Infinity,"Infinity","NaN",1e100,{},true]){
  throwsCode(()=>doseEstimate({...dose,flowMlMin:bad}),"invalid_flow");
  throwsCode(()=>doseEstimate({...dose,dropUl:bad}),"invalid_drop_volume");
  throwsCode(()=>doseEstimate({...dose,drops:bad}),"invalid_drops");
  throwsCode(()=>sampleEstimate({...sample,volumeMl:bad}),"invalid_volume");
  throwsCode(()=>sampleEstimate({...sample,minFlowLMin:bad}),"invalid_flow_range");
  throwsCode(()=>tubeEstimate({...tube,innerDiameterMm:bad}),"invalid_inner_diameter");
  throwsCode(()=>tubeEstimate({...tube,lengthCm:bad}),"invalid_length");
 }
});

test("input bounds and representable device units agree with the firmware helper",()=>{
 for(const [field,bad,code] of [["flowMlMin",10001,"invalid_flow"],["flowMlMin",50.5,"invalid_flow"],
  ["dropUl",1001,"invalid_drop_volume"],["dropUl",50.5,"invalid_drop_volume"],
  ["drops",1001,"invalid_drops"],["drops",5.5,"invalid_drops"]])throwsCode(()=>doseEstimate({...dose,[field]:bad}),code);
 for(const bad of [0.0009,10.001,2.5005])throwsCode(()=>tubeEstimate({...tube,innerDiameterMm:bad}),"invalid_inner_diameter");
 for(const bad of [0.09,10000.1,5.05])throwsCode(()=>tubeEstimate({...tube,lengthCm:bad}),"invalid_length");
 for(const bad of [0.0009,10.001,1.5005])throwsCode(()=>sampleEstimate({...sample,minFlowLMin:bad}),"invalid_flow_range");
 throwsCode(()=>sampleEstimate({...sample,volumeMl:10000.001}),"invalid_volume");
 assert.equal(pumpTimingLimits.volumeUl,10000000);
 assert.equal(sampleEstimate({volumeMl:10000,minFlowLMin:0.001,maxFlowLMin:0.001}).maxDurationMs,600000000);
 assert.ok(tubeEstimate({innerDiameterMm:10,lengthCm:10000,flowMlMin:1}).volumeUl<pumpTimingLimits.volumeUl);
 // Common decimal input must not fail due to binary floating-point noise.
 assert.equal(tubeEstimate({...tube,innerDiameterMm:"2.501",lengthCm:"50.1"}).volumeUl>0,true);
});

test("a tiny positive geometric volume may round to zero but remains explicitly non-runnable",()=>{
 const result=tubeEstimate({innerDiameterMm:0.001,lengthCm:0.1,flowMlMin:10000});
 assert.ok(result.volumeUl>0);assert.equal(result.durationMs,0);
 assert.equal(result.belowMillisecondResolution,true);assert.equal(result.belowCalibrationMin,true);
});

test("nearest millisecond and informational pulse boundaries never clamp the result",()=>{
 const estimate=volumeMl=>sampleEstimate({volumeMl,minFlowLMin:0.06,maxFlowLMin:0.06});
 assert.equal(estimate(0.24949).minDurationMs,249);
 assert.equal(estimate(0.2495).minDurationMs,250);
 assert.equal(estimate(0.2495).belowCalibrationMin,false);
 assert.equal(estimate(10).abovePulseMax,false);
 assert.equal(estimate(10.001).maxDurationMs,10001);assert.equal(estimate(10.001).abovePulseMax,true);
 assert.equal(doseEstimate({drops:1000,dropUl:1000,flowMlMin:1}).durationMs,60000000);
});
