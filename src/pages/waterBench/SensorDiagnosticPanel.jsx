import {useEffect,useRef,useState} from "react";
import waterBench from "../../services/waterBenchService";
import {rawDiagnostic} from "./sensorDiagnosticModel";
export default function SensorDiagnosticPanel({areaId,language}){
  const en=language==="en",t=(vi,eng)=>en?eng:vi;
  const [state,setState]=useState({status:"idle",data:null});
  const request=useRef(null),expiry=useRef(null);
  useEffect(()=>{
    let active=true;
    const refresh=()=>{if(active&&document.visibilityState==="visible"&&!request.current)void load();};
    const timer=setInterval(refresh,1800);
    const onVisibility=()=>{if(document.visibilityState==="visible")refresh();};
    document.addEventListener("visibilitychange",onVisibility);
    refresh();
    return ()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",onVisibility);request.current?.abort();clearTimeout(expiry.current);};
  },[areaId]);
  const load=async()=>{
    if(request.current)return;
    clearTimeout(expiry.current);
    const controller=new AbortController();request.current=controller;
    const start=performance.now();setState({status:"loading",data:null});
    try{
      const response=await waterBench.sensorDiagnostics(areaId,controller.signal);
      if(controller.signal.aborted||!request.current||request.current!==controller)return;
      const data=rawDiagnostic(response,performance.now()-start);
      setState({status:data?"fresh":"stale",data});
      if(data)expiry.current=setTimeout(()=>setState({status:"stale",data:null}),data.remaining);
    }catch{if(!controller.signal.aborted)setState({status:"error",data:null});}
    finally{if(request.current===controller)request.current=null;}
  };
  const status={idle:t("Chưa tải","Not loaded"),loading:t("Đang tải","Loading"),fresh:t("Ảnh chụp dữ liệu chẩn đoán","Diagnostic snapshot"),
    stale:t("Chưa có dữ liệu mới hoặc đã hết hạn","No fresh observation"),error:t("Không tải được chẩn đoán","Diagnostics unavailable")};
  return <section className="rounded-xl border border-[#dcebe8] bg-white p-5">
    <h3 className="font-semibold">{t("Chẩn đoán cảm biến WaterBench","WaterBench sensor diagnostics")}</h3>
    <p className="text-sm text-[#526f79]">{t("RAW chưa hiệu chuẩn — không phải pH, ppm hoặc °C.","Uncalibrated RAW — not pH, ppm or °C.")}</p>
    <p role="status" className="mt-2 text-sm">{status[state.status]}</p>
    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
      {Object.entries({"pH ADC (mV)":"phPinMv","TDS ADC (mV)":"tdsPinMv","RTD RAW":"rtdRaw","RTD fault":"rtdFault"}).map(([label,key])=><div key={key}>{label}: {state.data?.[key]??"—"}</div>)}
    </dl>
    <button type="button" disabled={state.status==="loading"} onClick={load} className="mt-3 rounded-lg border border-[#c9dfd9] px-3 py-2 text-sm">{t("Tải chẩn đoán","Read diagnostics")}</button>
  </section>;
}
