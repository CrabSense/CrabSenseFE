import {useCallback,useEffect,useRef,useState} from "react";
import PropTypes from "prop-types";
import waterBench from "../../services/waterBenchService";
import {rawDiagnostic,productionDiagnostic} from "./sensorDiagnosticModel";

SensorDiagnosticPanel.propTypes={areaId:PropTypes.string.isRequired,language:PropTypes.string};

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
  const field=state.data?.field;
  const at=state.data?.receivedAt;
  const locale=en?"en-US":"vi-VN";
  const status={idle:t("Chưa tải","Not loaded"),loading:t("Đang tải","Loading"),
    fresh:state.data?.source==="production"?t("Telemetry production — dữ liệu mới","Production telemetry — fresh observation"):t("Ảnh chụp dữ liệu chẩn đoán","Diagnostic snapshot"),
    stale:t("Chưa có dữ liệu mới hoặc đã hết hạn. Nếu chạy Production, kiểm tra đồng bộ Web của Kiosk.","No fresh observation. In Production, check Kiosk Web synchronization."),
    error:t("Không tải được chẩn đoán. Kiểm tra kết nối Backend rồi thử lại.","Diagnostics unavailable. Check Backend connection and retry.")};
  return <section className="rounded-xl border border-[#dcebe8] bg-white p-5">
    <h3 className="font-semibold">{t("Chẩn đoán cảm biến WaterBench","WaterBench sensor diagnostics")}</h3>
    <p role="status" className="mt-2 text-sm text-[#526f79]">{field?
      t("Số đo từ ESP32 Slave","ESP32 Slave readings"):status[state.status]}
      {field&&Number.isFinite(at)&&<span> · {t("Nhận lúc ","Received ")}{new Date(at).toLocaleTimeString(locale,{timeZone:"Asia/Ho_Chi_Minh",hour12:false})}</span>}</p>
    {field&&<dl className="mt-3 grid gap-3 sm:grid-cols-3">
      {[[t("Nhiệt độ PT100","PT100 temperature"),field.temperatureC,"°C",2],["pH",field.ph,"",2],["TDS",field.tdsPpm,"ppm",1]]
        .map(([name,value,unit,precision])=><div key={name} className="rounded-xl border border-[#d5e9e6] bg-[#f5fbfa] px-4 py-3">
          <dt className="text-sm text-[#476775]">{name}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-[#103951]">
            {value==null?"—":value.toLocaleString(locale,{maximumFractionDigits:precision})}
            <span className="ml-1 text-sm font-normal">{unit}</span>
          </dd>
          {value==null&&<dd className="text-xs text-amber-800">{name==="TDS"&&field.tdsStatus==="check_input_voltage"
            ?t("Kiểm tra điện áp đầu vào","Check input voltage"):t("Chưa có số đo hợp lệ","No valid reading")}</dd>}
        </div>)}
    </dl>}
    <p className="mt-4 text-sm font-medium text-[#526f79]">{t("Tín hiệu gốc từ bo Slave","Raw signals from the Slave")}</p>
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
