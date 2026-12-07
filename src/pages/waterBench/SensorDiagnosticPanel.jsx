import {useCallback,useEffect,useRef,useState} from "react";
import waterBench from "../../services/waterBenchService";
import {rawDiagnostic,productionDiagnostic} from "./sensorDiagnosticModel";

export default function SensorDiagnosticPanel({areaId,language}){
  const en=language==="en",t=(vi,eng)=>en?eng:vi;
  const [state,setState]=useState({status:"idle",data:null});
  const [busy,setBusy]=useState(false);
  const request=useRef(null),expiry=useRef(null);
  const load=useCallback(async()=>{
    if(request.current)return;
    const controller=new AbortController();
    request.current=controller;
    const start=performance.now();
    setBusy(true);
    // Polling must not erase a still-fresh sample or flicker to "Loading".
    setState(previous=>previous.status==="idle"?{status:"loading",data:null}:previous);
    let timeout;
    const deadline=new Promise((_,reject)=>{
      timeout=setTimeout(()=>{
        controller.abort();
        reject(new Error("Diagnostic request timed out"));
      },4000);
    });
    try{
      // Both endpoints are read-only, area-scoped. Production has a separate
      // telemetry stream; never turn on isolated commissioning during control.
      const [raw,control]=await Promise.allSettled([
        Promise.race([waterBench.sensorDiagnostics(areaId,controller.signal),deadline]),
        Promise.race([waterBench.control(areaId,controller.signal),deadline])
      ]);
      if(request.current!==controller)return;
      const diagnostic=raw.status==="fulfilled"?rawDiagnostic(raw.value,performance.now()-start):null;
      const data=diagnostic?{...diagnostic,source:"raw"}:
        control.status==="fulfilled"?productionDiagnostic(control.value):null;
      clearTimeout(expiry.current);
      if(data){
        setState({status:"fresh",data});
        expiry.current=setTimeout(()=>setState({status:"stale",data:null}),data.remaining);
      }else{
        const failed=raw.status==="rejected"&&control.status==="rejected";
        setState({status:failed?"error":"stale",data:null});
      }
    }catch{
      if(request.current===controller){
        clearTimeout(expiry.current);
        setState({status:"error",data:null});
      }
    }finally{
      clearTimeout(timeout);
      if(request.current===controller){request.current=null;setBusy(false);}
    }
  },[areaId]);
  useEffect(()=>{
    let active=true;
    const refresh=()=>{if(active&&document.visibilityState==="visible"&&!request.current)void load();};
    const timer=setInterval(refresh,1800);
    const onVisibility=()=>{if(document.visibilityState==="visible")refresh();};
    document.addEventListener("visibilitychange",onVisibility);
    refresh();
    return ()=>{
      active=false;clearInterval(timer);
      document.removeEventListener("visibilitychange",onVisibility);
      const current=request.current;request.current=null;current?.abort();
      clearTimeout(expiry.current);
    };
  },[load]);
  const status={idle:t("Chưa tải","Not loaded"),loading:t("Đang tải","Loading"),
    fresh:state.data?.source==="production"?t("Telemetry production — dữ liệu mới","Production telemetry — fresh observation"):t("Ảnh chụp dữ liệu chẩn đoán","Diagnostic snapshot"),
    stale:t("Chưa có dữ liệu mới hoặc đã hết hạn. Nếu chạy Production, kiểm tra đồng bộ Web của Kiosk.","No fresh observation. In Production, check Kiosk Web synchronization."),
    error:t("Không tải được chẩn đoán. Kiểm tra kết nối Backend rồi thử lại.","Diagnostics unavailable. Check Backend connection and retry.")};
  return <section className="rounded-xl border border-[#dcebe8] bg-white p-5">
    <h3 className="font-semibold">{t("Chẩn đoán cảm biến WaterBench","WaterBench sensor diagnostics")}</h3>
    <p className="text-sm text-[#526f79]">{t("RAW chưa hiệu chuẩn — không phải pH, ppm hoặc °C.","Uncalibrated RAW — not pH, ppm or °C.")}</p>
    <p role="status" className="mt-2 text-sm">{status[state.status]}</p>
    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
      {Object.entries({"pH ADC (mV)":"phPinMv","TDS ADC (mV)":"tdsPinMv","RTD RAW":"rtdRaw","RTD fault":"rtdFault"}).map(([label,key])=><div key={key}>{label}: {state.data?.[key]??"—"}</div>)}
    </dl>
    {state.data?.source==="production"&&<div className="mt-2 text-sm text-[#526f79]">
      <p>{t("Nhiệt độ báo từ firmware (°C)","Firmware-reported temperature (°C)")}: {state.data.temperatureC??"—"}</p>
      <p>{t("Production không gửi RTD RAW/fault; không suy ra các giá trị này từ nhiệt độ.","Production does not report RTD RAW/fault; these values are not inferred from temperature.")}</p>
    </div>}
    <button type="button" disabled={busy} onClick={load} className="mt-3 rounded-lg border border-[#c9dfd9] px-3 py-2 text-sm">{t("Tải chẩn đoán","Read diagnostics")}</button>
  </section>;
}
