import { useCallback, useRef, useEffect, useState } from "react";
import { BellRing, RefreshCw } from "lucide-react";
import alertService from "../services/alertService";
import useSelectedArea from "../hooks/useSelectedArea";

const panel = "rounded-xl border border-[#dcebe8] bg-[#ffffff] p-5";
const button = "rounded-lg border border-[#c9dfd9] px-3 py-2 text-sm text-[#244b60] hover:border-[#147e75] disabled:opacity-40";
const field = "w-full rounded-lg border border-[#c9dfd9] bg-[#edf6f5] px-3 py-2 text-sm text-[#153b56]";

import authService from "../services/authService";
import useTranslation from "../hooks/useTranslation";
import {canReceive,labels} from "./alertPolicy";

export default function AlertManagement() {
  const {selectedAreaId}=useSelectedArea();
  return <AreaAlerts key={selectedAreaId || "all"} />;
}
function AreaAlerts(){
  const {language}=useTranslation();
  const tr=useCallback((vi,en)=>language==="en"?en:vi,[language]);
  const label=value=>language==="en"?(value==="InProgress"?"In progress":value):labels[value]??value;
  const formatDate=value=>value?new Date(value).toLocaleString(language==="en"?"en-GB":"vi-VN",{timeZone:"Asia/Ho_Chi_Minh"}):"—";
  const generation=useRef({value:0}).current;
  const [page,setPage]=useState(1);
  const role=authService.getStoredUser()?.role;
  const { selectedAreaId } = useSelectedArea();

  const [tab, setTab] = useState("active");
  const [days, setDays] = useState(30);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load=useCallback(async()=>{
    const version=++generation.value;
    setLoading(true);
    setError("");
    setAlerts([]);
    try{
      const options={page,pageSize:25,farmingAreaId:selectedAreaId};
      const rows=tab==="history"?await alertService.getHistory({...options,days}):await alertService.getAll(options);
      if(version!==generation.value)return;
      if(!rows.length&&page>1)setPage(p=>p-1);
      else setAlerts(rows);
    }catch{
      if(version===generation.value)setError(tr("Không tải được cảnh báo.","Unable to load alerts."));
    }finally{
      if(version===generation.value)setLoading(false);
    }
  },[tab,days,page,selectedAreaId,tr,generation]);
  useEffect(()=>{
    setNotice("");
    load();
    return ()=>{generation.value++;};
  },[load,generation]);
  const execute=async id=>{
    if(busy||!alerts.some(a=>a.id===id&&canReceive(role,a)))return;
    const version=generation.value;
    setBusy(true);setNotice("");
    try{
      await alertService.acknowledge(id);
      if(version!==generation.value)return;
      setNotice(tr("Đã tiếp nhận cảnh báo.","Alert acknowledged."));
      await load();
    }catch{
      if(version===generation.value)setError(tr("Không thể tiếp nhận cảnh báo.","Unable to acknowledge alert."));
    }finally{setBusy(false);}
  };
  return (
    <main className="mx-auto max-w-[1500px] space-y-5 text-[#153b56]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            <BellRing className="text-[#147e75]" />
            {tr("Quản lý cảnh báo","Alert Management")}
          </h1>
          <p className="mt-2 text-sm text-[#526f79]">
            {tr("Theo dõi và tiếp nhận cảnh báo tại khu nuôi.","Monitor and acknowledge farm alerts.")}
          </p>
        </div>

        <button
          className={button}
          disabled={loading || busy}
          onClick={load}
        >
          <RefreshCw size={16} className="mr-2 inline" />
          {tr("Làm mới","Refresh")}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          className={`${button} ${
            tab === "active" ? "border-[#147e75] text-[#147e75]" : ""
          }`}
          disabled={busy} onClick={()=>{setPage(1);setTab("active");}}
        >
          {tr("Sự cố đang mở","Open incidents")}
        </button>

        <button
          className={`${button} ${
            tab === "history" ? "border-[#147e75] text-[#147e75]" : ""
          }`}
          disabled={busy} onClick={()=>{setPage(1);setTab("history");}}
        >
          {tr("Lịch sử cảnh báo","Alert history")}
        </button>

        {tab === "history" && (
          <select
            className={field}
            value={days}
            disabled={busy} onChange={(e)=>{setPage(1);setDays(Number(e.target.value));}}
          >
            <option value={7}>7 {tr("ngày","days")}</option>
            <option value={30}>30 {tr("ngày","days")}</option>
            <option value={90}>90 {tr("ngày","days")}</option>
          </select>
        )}
      </div>

      {selectedAreaId && (
        <p className="text-xs text-[#526f79]">
          {tr("Đã lọc theo khu nuôi đang chọn.","Filtered by selected farming area.")}
        </p>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-red-500/40 p-3 text-red-400">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-lg border border-[#147e75]/40 p-3 text-[#147e75]">
          {notice}
        </div>
      )}

      <section className={panel}>
        {loading ? (
          <p>{tr("Đang tải cảnh báo…","Loading alerts…")}</p>
        ) : alerts.length === 0 ? (
          <p className="text-[#526f79]">
            {tr("Không có cảnh báo trong phạm vi đang xem.","No alerts in this view.")}
          </p>
        ) : (
          <div className="space-y-4">
            {alerts.map((alert) => {
              const title = ({
                device_disconnect: tr("Controller mất kết nối", "Controller disconnected"),
                kiosk_disconnect: tr("Kiosk mất kết nối", "Kiosk disconnected"),
                sensor_disconnect: tr("Cảm biến mất kết nối", "Sensor disconnected"),
              })[alert.incidentType] ?? (alert.title || alert.message);
              const description = alert.description || alert.message;
              return (
              <article
                key={alert.id}
                className="rounded-xl border border-[#dcebe8] bg-[#f7fbfa] p-4"
              >
                <div className="flex flex-wrap justify-between gap-4">
                  <div className="flex-1">
                    <h2 className="font-semibold">
                      {title}
                    </h2>

                    {description && description !== title && (
                      <p className="mt-2 break-words text-sm text-[#244b60]">{description}</p>
                    )}

                    <p className="mt-3 text-xs text-[#526f79]">
                      {alert.farmingAreaName ||
                        alert.locationLabel ||
                        tr("Hệ thống","System")}
                      {" · "}
                      {formatDate(tab==="history"?alert.resolvedAt??alert.createdAt:alert.lastOccurredAt??alert.createdAt)}
                    </p>

                    {alert.sensorCode && (
                      <p className="mt-1 text-xs text-[#526f79]">
                        {tr("Cảm biến","Sensor")}: {alert.sensorCode} {alert.sensorId&&<a className="ml-2 underline" href={"#/environmental-thresholds?sensorId="+encodeURIComponent(alert.sensorId)}>{tr("Xem ngưỡng","View thresholds")}</a>}
                      </p>
                    )}

                    {alert.aiRecommendation && (
                      <p className="mt-3 rounded-lg border border-[#dcebe8] p-3 text-sm text-[#244b60]">
                        {tr("Đề xuất","Recommendation")}: {alert.aiRecommendation}
                      </p>
                    )}
                  </div>

                  <div className="text-right text-sm">
                    <p
                      className={
                        alert.severity === "Critical"
                          ? "font-semibold text-red-400"
                          : "font-semibold text-yellow-400"
                      }
                    >
                      {label(alert.severity)}
                    </p>

                    <p className="mt-1">{label(alert.status)}</p>

                    {alert.triggerValue != null && (
                      <p className="mt-2 text-xs">
                        {tr("Giá trị","Value")}: {alert.triggerValue} {alert.unit || ""}
                      </p>
                    )}
                  </div>
                </div>

                {tab === "active" && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {canReceive(role,alert) && (
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() =>
                          execute(alert.id)
                        }
                      >
                        {tr("Tiếp nhận","Acknowledge")}
                      </button>
                    )}
                  </div>
                )}
              </article>
              );
            })}
          </div>
        )}
        <nav className="flex gap-3 mt-4">
          <button className={button} disabled={busy||loading||page===1} onClick={()=>setPage(page-1)}>{tr("Trước","Previous")}</button>
          <span>{tr("Trang","Page")} {page}</span>
          <button className={button} disabled={busy||loading||alerts.length<25} onClick={()=>setPage(page+1)}>{tr("Sau","Next")}</button>
        </nav>
      </section>
    </main>
  );
}
