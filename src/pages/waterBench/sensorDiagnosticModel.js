export function rawDiagnostic(data,elapsedMs=0){
  if(data?.schema!==1||data.source!=="slave_adc1"||data.quality!=="uncalibrated_diagnostic"||
     data.calibrated!==false||data.ph!==null||data.tdsPpm!==null||data.temperatureC!==null||
     data.fresh!==true||!Number.isInteger(data.ageMs)||data.ageMs<0||data.ageMs>=3000||
     !Number.isFinite(elapsedMs)||elapsedMs<0)return null;
  const remaining=3000-data.ageMs-Math.ceil(elapsedMs);
  if(remaining<=0)return null;
  const raw=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:null;
  return {remaining,phPinMv:raw(data.phPinMv,2999),tdsPinMv:raw(data.tdsPinMv,2999),
    rtdRaw:raw(data.rtdRaw,32767),rtdFault:raw(data.rtdFault,255)};
}
