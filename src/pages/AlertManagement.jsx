import { useCallback, useRef, useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowLeft, BellRing, RefreshCw } from "lucide-react";
import { groupTitle, kinds, mayReceive, returnPath, statusLabel } from "../components/dashboard/alerts/alertFlow";
import { useDashboardRefresh, useRefreshSchedule } from "../hooks/useDashboardRefresh";
import alertService from "../services/alertService";
import useSelectedArea from "../hooks/useSelectedArea";
import authService from "../services/authService";
import useTranslation from "../hooks/useTranslation";

const panel = "rounded-xl border border-[#dcebe8] bg-[#ffffff] p-5";
const button = "rounded-lg border border-[#c9dfd9] px-3 py-2 text-sm text-[#244b60] hover:border-[#147e75] disabled:opacity-40";
const field = "w-full rounded-lg border border-[#c9dfd9] bg-[#edf6f5] px-3 py-2 text-sm text-[#153b56]";

export default function AlertManagement() {
  const {selectedAreaId}=useSelectedArea();
  const [params] = useSearchParams();
  return <AreaAlerts key={JSON.stringify([selectedAreaId, params.get("alertId"), params.get("sourceKind"),
    params.get("incidentStatus"), params.get("rowId"), params.get("operationalOnly")])} />;
}
function AreaAlerts(){
  const [params, setParams] = useSearchParams();
  const alertId = params.get("alertId");
  const { state } = useLocation();
  const schedule = useRefreshSchedule();
  const { online, denied } = useDashboardRefresh();
  const sourceKind = params.get("sourceKind") || "";
  const incidentStatus = params.get("incidentStatus") || "";
  const rowId = params.get("rowId");
  const operationalOnly = params.get("operationalOnly") === "true";
  const changeFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true, state });
  };
  const list = new URLSearchParams(params);
  list.delete("alertId");
  const {language}=useTranslation();
  const tr=useCallback((vi,en)=>language==="en"?en:vi,[language]);
  const label = value => statusLabel(value, tr);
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
      let rows;
      if (alertId) {
        const alert = await alertService.getById(alertId);
        rows = alert?.id === alertId && (!selectedAreaId || alert.farmingAreaId === selectedAreaId) ? [alert] : [];
      } else {
        rows = tab==="history" ? await alertService.getHistory({...options,days}) :
          await alertService.getAll({...options, sourceKind, incidentStatus, rowId, operationalOnly});
      }
      if(version!==generation.value)return;
      if(!rows.length&&page>1)setPage(p=>p-1);
      else setAlerts(rows);
    } catch (error) {
      if (version !== generation.value) return;
      if ([401, 403].includes(error?.status)) schedule.revoke();
      else setError(error?.status === 404
        ? tr("Không tìm thấy cảnh báo trong khu nuôi này.", "Alert not found in this area.")
        : tr("Không tải được cảnh báo.", "Unable to load alerts."));
    }finally{
      if(version===generation.value)setLoading(false);
    }
  },[alertId,tab,days,page,selectedAreaId,tr,generation,sourceKind,incidentStatus,rowId,operationalOnly,schedule]);
  useEffect(()=>{
    setNotice("");
    if (online && !denied) load();
    return ()=>{generation.value++;};
  },[load,generation,online,denied]);
  const execute=async id=>{
    if(!online||denied||busy||loading||!alerts.some(a=>a.id===id&&mayReceive(role,a)))return;
    const version=generation.value;
    setBusy(true);setNotice("");
    try{
      await alertService.acknowledge(id);
      if(version!==generation.value)return;
      setNotice(tr("Đã tiếp nhận cảnh báo.","Alert acknowledged."));
      await Promise.all([load(), schedule.refresh(["notifications"])]);
    } catch (error) {
      if (version !== generation.value) return;
      if ([401, 403].includes(error?.status)) {
        schedule.revoke();
        return;
      }
      setNotice([404, 409].includes(error?.status)
        ? tr("Cảnh báo đã thay đổi. Vui lòng kiểm tra lại.", "The alert changed. Please review it again.")
        : tr("Không thể tiếp nhận cảnh báo.", "Could not acknowledge the alert."));
      await load();
    }finally{setBusy(false);}
  };
  if (denied) return null;
  return (
    <main className="mx-auto max-w-[1500px] space-y-5 text-[#153b56]">
      {params.get("from") === "monitoring" && <Link className="inline-flex items-center gap-2 font-medium text-[#087b72]"
        to={"/monitoring?farmingAreaId=" + encodeURIComponent(state?.monitoringAreaId || selectedAreaId || "all")}>
        <ArrowLeft size={18} />{tr("Quay lại Giám sát", "Back to monitoring")}
      </Link>}
      {params.get("from") === "dashboard" && <Link className="inline-flex items-center gap-2 font-medium text-[#087b72]"
        to={returnPath(state?.areaView ? state.areaView.areaId : selectedAreaId, state?.dashboardSearch)}
        state={state?.areaView ? { areaView: state.areaView } : undefined}>
        <ArrowLeft size={18} />{tr("Quay lại Dashboard", "Back to Dashboard")}
      </Link>}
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
          disabled={!online || loading || busy}
          onClick={load}
        >
          <RefreshCw size={16} className="mr-2 inline" />
          {tr("Làm mới","Refresh")}
        </button>
      </div>

      {alertId ? (
        <Link className={button + " inline-flex"} to={"/alerts?" + list} state={state}>
          {tr("Xem danh sách cảnh báo", "View alerts")}
        </Link>
      ) : <div className="flex flex-wrap items-center gap-3">
        <button
          className={`${button} ${
            tab === "active" ? "border-[#147e75] text-[#147e75]" : ""
          }`}
          disabled={busy} onClick={()=>{setPage(1);setTab("active");}}
        >
          {tr("Sự cố đang mở","Open incidents")}
        </button>

        {rowId ? <button type="button" className={button} onClick={() => changeFilter("rowId", "")}>
          {tr("Bỏ lọc dãy", "Clear row filter")} ×
        </button> : <button
          className={`${button} ${
            tab === "history" ? "border-[#147e75] text-[#147e75]" : ""
          }`}
          disabled={busy} onClick={()=>{setPage(1);setTab("history");}}
        >
          {tr("Lịch sử cảnh báo","Alert history")}
        </button>}

        {tab === "active" && <>
          <select className={field + " sm:w-auto"} aria-label={tr("Nhóm cảnh báo", "Alert group")} value={sourceKind}
            disabled={busy || !online} onChange={e => changeFilter("sourceKind", e.target.value)}>
            <option value="">{tr("Tất cả nhóm", "All groups")}</option>
            {Object.keys(kinds).map(kind => <option key={kind} value={kind}>{groupTitle(kind, tr)}</option>)}
          </select>
          <select className={field + " sm:w-auto"} aria-label={tr("Trạng thái", "Status")} value={incidentStatus}
            disabled={busy || !online} onChange={e => changeFilter("incidentStatus", e.target.value)}>
            <option value="">{tr("Tất cả trạng thái", "All statuses")}</option>
            {["Active", "Acknowledged", "InProgress"].map(status => <option key={status} value={status}>{label(status)}</option>)}
          </select>
        </>}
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
      </div>}

      {selectedAreaId && (
        <p className="text-xs text-[#526f79]">
          {tr("Đã lọc theo khu nuôi đang chọn.","Filtered by selected farming area.")}
        </p>
      )}

      {!online && <p role="status">{tr("Mất kết nối mạng. Chỉ có thể xem dữ liệu đã tải.", "Offline. Showing previously loaded data.")}</p>}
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
        {error ? null : loading ? (
          <p>{tr("Đang tải cảnh báo…","Loading alerts…")}</p>
        ) : alerts.length === 0 ? (
          <p className="text-[#526f79]">
            {tr("Không có cảnh báo trong phạm vi đang xem.","No alerts in this view.")}
          </p>
        ) : (
          <div className="space-y-4">
            {alerts.map((alert) => {
              const kind = alert.source?.sourceKind;
              const title = ["waterbench", "verify"].includes(kind) ? groupTitle(kind, tr) : ({
                device_disconnect: tr("Controller mất kết nối", "Controller disconnected"),
                kiosk_disconnect: tr("Kiosk mất kết nối", "Kiosk disconnected"),
                sensor_disconnect: tr("Cảm biến mất kết nối", "Sensor disconnected"),
              })[alert.incidentType] ?? (alert.title || alert.message);
              const description = alert.requiresSourceVerification ? null : alert.description || alert.message;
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

                    {alert.source?.boardRole && <p className="mt-1 text-sm font-medium">
                      WaterBench {alert.source.boardRole} · {alert.sourceLabel}
                    </p>}
                    {alert.source?.sourceReasonCode === "upstream_kiosk_offline" && <p className="mt-2 text-sm text-amber-800">
                      {tr("Kiosk đang mất kết nối. Chưa thể xác nhận trạng thái thực tế tại trại.",
                        "Kiosk disconnected. The on-site status is unconfirmed.")}
                    </p>}
                    {description && description !== title && (
                      <p className="mt-2 break-words text-sm text-[#244b60]">{description}</p>
                    )}

                    <p className="mt-3 text-xs text-[#526f79]">
                      {alert.farmingAreaName ||
                        alert.locationLabel ||
                        tr("Hệ thống","System")}
                      {" · "}
                      {formatDate(tab==="history"?alert.resolvedAt??alert.createdAt:alert.createdAt)}
                    </p>

                    {alert.sensorCode && (
                      <p className="mt-1 text-xs text-[#526f79]">
                        {tr("Cảm biến","Sensor")}: {alert.sensorCode} {alert.sensorId&&<a className="ml-2 underline" href={"#/environmental-thresholds?sensorId="+encodeURIComponent(alert.sensorId)}>{tr("Xem ngưỡng","View thresholds")}</a>}
                      </p>
                    )}

                    {alert.requiresSourceVerification ? (
                      <p className="mt-3 rounded-lg border border-violet-100 bg-violet-50 p-3 text-sm text-violet-800">
                        {tr("Kiểm tra lại nguồn cảnh báo và khu nuôi đã gán trước khi tiếp nhận.",
                          "Verify the alert source and its assigned area before acknowledging.")}
                      </p>
                    ) : alert.aiRecommendation && (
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
                    {alert.requiresSourceVerification && (
                      <p className="mt-1 font-medium text-violet-700">{tr("Cần xác minh nguồn","Verify source")}</p>
                    )}

                    {alert.triggerValue != null && (
                      <p className="mt-2 text-xs">
                        {tr("Giá trị","Value")}: {alert.triggerValue} {alert.unit || ""}
                      </p>
                    )}
                  </div>
                </div>

                {tab === "active" && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {mayReceive(role,alert) && (
                      <button
                        className={button}
                        disabled={busy || !online}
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
        {!alertId && <nav className="flex gap-3 mt-4">
          <button className={button} disabled={busy||loading||page===1} onClick={()=>setPage(page-1)}>{tr("Trước","Previous")}</button>
          <span>{tr("Trang","Page")} {page}</span>
          <button className={button} disabled={busy||loading||alerts.length<25} onClick={()=>setPage(page+1)}>{tr("Sau","Next")}</button>
        </nav>}
      </section>
    </main>
  );
}
