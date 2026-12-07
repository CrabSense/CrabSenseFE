export function rawDiagnostic(data,elapsedMs=0){
  if(data?.schema!==1||data.source!=="slave_adc1"||data.quality!=="uncalibrated_diagnostic"||
     data.calibrated!==false||data.ph!==null||data.tdsPpm!==null||data.temperatureC!==null||
     data.fresh!==true||!Number.isInteger(data.ageMs)||data.ageMs<0||data.ageMs>=5000||
     !Number.isFinite(elapsedMs)||elapsedMs<0)return null;
  const remaining=5000-data.ageMs-Math.ceil(elapsedMs);
  if(remaining<=0)return null;
  const raw=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:null;
  return {remaining,phPinMv:raw(data.phPinMv,2999),tdsPinMv:raw(data.tdsPinMv,2999),
    rtdRaw:raw(data.rtdRaw,32767),rtdFault:raw(data.rtdFault,255)};
}

// Production telemetry is a different, read-only observation source. Never
// synthesize RTD counts or fault codes from the firmware's temperature report.
export function productionDiagnostic(control,now=Date.now()){
  const status=control?.status,telemetry=status?.telemetry;
  if(control?.stale!==false||status?.identified!==true||status.enabled!==true||
     status.remoteControlEnabled!==true||status.slave?.role!=="slave"||
     !/^[0-9a-f]{12}$/.test(status.slave.hardwareId??"")||telemetry?.link!=="1"||
     !Number.isFinite(now))return null;
  const times=[control.receivedAt,control.observedAt,status.telemetryReceivedAt].map(v=>typeof v==="string"?Date.parse(v):NaN);
  if(times.some(t=>!Number.isFinite(t)||t-now>500||now-t>=5000))return null;
  // A fresh control envelope must not make old sensor readings fresh.
  const remaining=5000-Math.max(0,...times.map(t=>now-t));
  const number=v=>typeof v==="string"&&/^-?\d+(\.\d+)?$/.test(v)?Number(v):NaN;
  const mv=v=>{const n=number(v);return Number.isFinite(n)&&n>=0&&n<3?Math.round(n*1000):null;};
  const phPinMv=mv(telemetry.slave_gpio1_v),tdsPinMv=mv(telemetry.slave_gpio2_v);
  const temp=number(telemetry.temp_c),temperatureC=Number.isFinite(temp)&&temp>=-10&&temp<=60?temp:null;
  if(phPinMv===null&&tdsPinMv===null&&temperatureC===null)return null;
  return {remaining,phPinMv,tdsPinMv,rtdRaw:null,rtdFault:null,temperatureC,source:"production"};
}
