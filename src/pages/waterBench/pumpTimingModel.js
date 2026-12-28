// Nominal estimates only. These functions neither produce control requests nor
// replace the firmware's measured dosing calibration.
export const pumpTimingLimits=Object.freeze({
 flowMlMin:10000,dropUl:1000,drops:1000,innerDiameterUm:10000,lengthMm:100000,
 volumeUl:10000000,calibrationMinMs:250,pulseMaxMs:10000,primeMaxMs:60000
});

function positive(value,code){
 if(!["number","string"].includes(typeof value)||typeof value==="string"&&value.trim()==="")throw new RangeError(code);
 const number=Number(value);
 if(!Number.isFinite(number)||number<=0)throw new RangeError(code);
 return number;
}

function integerUnits(value,scale,max,code){
 const scaled=positive(value,code)*scale,rounded=Math.round(scaled);
 // Decimal mm/cm inputs must be representable as whole µm/mm, respectively.
 // Permit floating-point representation noise, not a fractional device unit.
 if(!Number.isFinite(scaled)||rounded<1||rounded>max||Math.abs(scaled-rounded)>Number.EPSILON*Math.max(1,Math.abs(scaled))*8)
  throw new RangeError(code);
 return rounded;
}

function timing(volumeUl,flowMlMin){
 if(!Number.isFinite(volumeUl)||volumeUl<=0||volumeUl>pumpTimingLimits.volumeUl)throw new RangeError("estimate_out_of_range");
 const rawMs=volumeUl*60/flowMlMin,durationMs=Math.floor(rawMs+0.5);
 if(!Number.isSafeInteger(durationMs)||durationMs<0||durationMs>0xffffffff)throw new RangeError("estimate_out_of_range");
 return {durationMs,belowMillisecondResolution:durationMs===0,
  belowCalibrationMin:durationMs<pumpTimingLimits.calibrationMinMs,
  abovePulseMax:durationMs>pumpTimingLimits.pulseMaxMs,
  exceedsPrimeLimit:durationMs>pumpTimingLimits.primeMaxMs};
}

export function doseEstimate({drops,dropUl,flowMlMin}={}){
 const count=integerUnits(drops,1,pumpTimingLimits.drops,"invalid_drops");
 const perDrop=integerUnits(dropUl,1,pumpTimingLimits.dropUl,"invalid_drop_volume");
 const flow=integerUnits(flowMlMin,1,pumpTimingLimits.flowMlMin,"invalid_flow");
 const volumeUl=count*perDrop;
 return {volumeUl,volumeMl:volumeUl/1000,...timing(volumeUl,flow)};
}

export function sampleEstimate({volumeMl,minFlowLMin,maxFlowLMin}={}){
 const volume=positive(volumeMl,"invalid_volume");
 if(volume>pumpTimingLimits.volumeUl/1000)throw new RangeError("invalid_volume");
 const minFlow=integerUnits(minFlowLMin,1000,pumpTimingLimits.flowMlMin,"invalid_flow_range");
 const maxFlow=integerUnits(maxFlowLMin,1000,pumpTimingLimits.flowMlMin,"invalid_flow_range");
 if(minFlow>maxFlow)throw new RangeError("invalid_flow_range");
 const fastest=timing(volume*1000,maxFlow),slowest=timing(volume*1000,minFlow);
 return {minDurationMs:fastest.durationMs,maxDurationMs:slowest.durationMs,
  belowMillisecondResolution:fastest.belowMillisecondResolution,
  belowCalibrationMin:fastest.belowCalibrationMin,abovePulseMax:slowest.abovePulseMax};
}

export function tubeEstimate({innerDiameterMm,lengthCm,flowMlMin}={}){
 const diameterUm=integerUnits(innerDiameterMm,1000,pumpTimingLimits.innerDiameterUm,"invalid_inner_diameter");
 const lengthMm=integerUnits(lengthCm,10,pumpTimingLimits.lengthMm,"invalid_length");
 const flow=integerUnits(flowMlMin,1,pumpTimingLimits.flowMlMin,"invalid_flow");
 const diameterMm=diameterUm/1000;
 const volumeUl=Math.PI*diameterMm*diameterMm*lengthMm/4;
 // Use the unrounded geometric volume for timing, including sub-µL volumes.
 return {volumeUl,volumeMl:volumeUl/1000,...timing(volumeUl,flow)};
}

// Minimise the worst relative error across the three fixed outlets.
export function sharedFeedEstimate({pump,ms,volumes,tolerance=5}){
 const target=pump==="Y2"?5:pump==="Y6"?10:null;
 const duration=Number(ms),limit=Number(tolerance);
 if(!target||!Number.isInteger(duration)||duration<250||duration>10000||
    !Array.isArray(volumes)||volumes.length!==3||!volumes.every(v=>Number.isFinite(+v)&&+v>0)||
    !Number.isFinite(limit)||limit<=0||limit>100)throw new Error("invalid_measurement");
 const ideal=2*target*duration/(Math.min(...volumes)+Math.max(...volumes));
 const worst=time=>Math.max(...volumes.map(v=>Math.abs(v*time/duration-target)/target*100));
 const a=Math.floor(ideal),b=Math.ceil(ideal),best=worst(a)<worst(b)?a:b;
 if(!Number.isFinite(best)||best<250||best>10000||(pump==="Y6"&&best===10000))throw new Error("pulse_range");
 if(worst(best)>limit+1e-9)throw new Error("unbalanced");
 return {durationMs:best,predicted:volumes.map(v=>v*best/duration),maxTailMs:pump==="Y6"?10000-best:null};
}
