import { useEffect } from "react";
import PropTypes from "prop-types";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, Camera, ChevronLeft, ChevronRight, CircuitBoard, Clock3,
  Cpu, Droplet, Droplets, MonitorDot, Server, ShieldAlert, Thermometer, TriangleAlert, Waves, Wrench,
} from "lucide-react";
import useRasWater from "../../hooks/useRasWater";
import { readingAssessment } from "../../services/rasWaterModel";
import { gateway, sensorState } from "../../services/monitoringModel";
import { devicePresentation, displayName } from "../dashboard/stats/dashboardCards";
import { groupTitle } from "../dashboard/alerts/alertFlow";
import { describePump, states } from "../dashboard/ras-equipment/rasEquipment";
import SectionState from "../dashboard/states/SectionState";
import DashboardAlerts from "../dashboard/DashboardAlerts";

const shared = { tr: PropTypes.func, t: PropTypes.func, format: PropTypes.object, open: PropTypes.func,
  areaId: PropTypes.string, selectedArea: PropTypes.object, areas: PropTypes.array, water: PropTypes.object,
  devices: PropTypes.object, ras: PropTypes.object, overview: PropTypes.object, modern: PropTypes.bool };

export function Badge({ text, tone = "good" }) {
  return <span className={"badge " + tone}><i className="dot"/>{text}</span>;
}
Badge.propTypes = { text: PropTypes.string, tone: PropTypes.string };

export function Metrics({ overview, devices, tr, jump, legacyCounts, modern, format }) {
  const d = overview.data;
  const totals = devices.data?.deviceTotals;
  const maintenance = modern ? d?.maintenanceBoxes : legacyCounts?.maintenance;
  const code = modern ? d?.maintenanceCode : legacyCounts?.code;
  const tiles = [
    ["iot-devices", "green", tr("Thiết bị IoT","IoT devices"), totals?.onlineDevices, totals?.totalDevices,
      totals?.iotOnlinePercentage != null ? format.value(totals.iotOnlinePercentage) + tr("% trực tuyến","% online") : "",
      "monitor-devices"],
    ["farming-boxes","blue",tr("Hộp đang nuôi","Occupied boxes"),d?.occupiedBoxes,d?.totalBoxes,
      d ? d.availableBoxes + tr(" hộp sẵn sàng"," available") : "", "monitor-boxes", "occupied"],
    [null,"amber",tr("Hộp bảo trì","Maintenance"),maintenance,null,
      code || tr("Xem danh sách","View boxes"), "monitor-boxes", "maintenance"],
    ["open-alerts","red",tr("Cảnh báo đang mở","Open alerts"),d?.operationalOpenAlerts,null,
      d?.unverifiedSourceAlerts ? d.unverifiedSourceAlerts + tr(" cần xác minh nguồn"," unverified") :
        d ? d.acknowledgeableAlerts + tr(" có thể tiếp nhận"," actionable") : "", "monitor-incidents"],
  ];
  return <div className="kpis">{tiles.map(([img,tone,label,n,total,sub,id,state]) =>
    <button key={tone} type="button" className={"panel kpi " + tone} onClick={() => jump(id,state)}>
      <span className="kname">{img ? <img className="ksvg" alt="" src={import.meta.env.BASE_URL+"icons/"+img+".svg"}/>
        : <i className="ico amber"><Wrench size={21}/></i>}{label}<ArrowUpRight className="arrow" size={18}/></span>
      <span className="kfoot"><span className="knum">{n ?? "—"}{total != null && <small>/ {total}</small>}</span>
        <span className="kdesc">{sub}</span></span>
    </button>)}</div>;
}
Metrics.propTypes = { ...shared, jump: PropTypes.func, legacyCounts: PropTypes.object };

export function Water({ water, areaId, tr, format, open }) {
  const { data } = water;
  const ras = useRasWater(areaId);
  const [params] = useSearchParams();
  const focus = params.get("waterMetric"), source = params.get("waterSource");
  const linked = params.get("from") === "dashboard" && areaId && params.get("farmingAreaId") === areaId;
  const active = linked && data?.metrics.find(m => m.kind === focus && (!source || m.sourceId === source));
  const bench = data?.metrics[0]?.source === "waterbench";
  const extra = ras.readings.filter(r => !["temperature","ph","tds","do","dissolvedoxygen","dissolved_oxygen"].includes(r.kind));
  const styles = {
    temperature: [Thermometer, "orange", tr("Nhiệt độ","Temperature")],
    ph: [Droplet,"blue","pH"], tds: [Waves,"violet","TDS"],
  };
  return <section className="panel water">
    <div className="bar"><h2><Droplets size={23}/>{tr("Chất lượng nước hiện tại","Current water quality")}</h2>
      {data && <span className="source">{bench ? "WaterBench · ESP32 Slave" : tr("Nước RAS chung cấp khu","Area RAS")}</span>}
      {bench && <Badge text={data.stationStatus === "connected" ? tr("Đang kết nối","Connected") :
        data.stationStatus === "stale" ? tr("Dữ liệu cũ","Stale") : tr("Chưa xác minh","Unverified")}
        tone={data.stationStatus === "connected" ? "good" : "hold"}/>}
      {areaId && <Link className="link" to={"/water-bench?farmingAreaId="+areaId}>
        {tr("Xem phân tích nước","Water analysis")}<ArrowUpRight size={16}/></Link>}</div>
    {!areaId && <p className="empty">{tr("Chọn một khu cụ thể để xem phép đo.","Select an area to view readings.")}</p>}
    <SectionState query={water}/>
    {linked && focus && data && !active && <p role="status">{tr("Nguồn đo đã thay đổi.","Reading source changed.")}</p>}
    {data && <div className="sensors">{data.metrics.map(m => {
      const [Icon,tone,label] = styles[m.kind];
      const [text, status] = sensorState(m,tr);
      return <button type="button" className={"sensor " + tone} key={m.kind} data-focus={m === active}
        onClick={() => open({ type:"water", item:m, label })}>
        <span className="stitle"><i className={"ico " + tone}><Icon size={21}/></i>{label}
          <ArrowUpRight className="arrow" size={17}/></span>
        <span className="reading"><strong>{format.value(m.current)} <small>{m.kind !== "ph" && m.unit}</small></strong>
          <Badge text={text} tone={status}/></span>
        <span className="time"><Clock3 size={14}/>{format.precise(m.measuredAt ?? m.lastValidMeasuredAt).split(" · ")[0]}
          {m.sensorCode && " · " + m.sensorCode}</span>
      </button>;
    })}</div>}
    {extra.map(r => <article className="extra" data-testid="ras-sensor" key={r.id}>
      <b>{r.label} · {r.code}</b> {r.value} {r.unit} · {format.precise(r.measuredAt)} · {readingAssessment(r,ras.now)}
    </article>)}
  </section>;
}
Water.propTypes = shared;

export function Devices({ devices, overview, ras, areaId, areas, page, changePage, tr, t, open }) {
  const data = devices.data;
  const [label, tone] = gateway(overview.data,tr);
  useEffect(() => {
    if (data && !data.items.length && page > 1) changePage(1);
  }, [data,page,changePage]);
  return <section className="panel devs" id="monitor-devices" tabIndex={-1}>
    <div className="bar"><h2><MonitorDot size={22}/>{tr("Trạng thái thiết bị IoT","IoT device status")}</h2>
      <div className="gateway"><Server size={15}/>Kiosk<Badge text={label} tone={tone}/></div></div>
    <SectionState query={devices}/>
    {data && !data.items.length && <p className="empty">{tr("Chưa khai báo thiết bị.","No devices registered.")}</p>}
    {data?.items.map(item => {
      const board = /^waterbench-(master|slave)-[a-f0-9]{12}$/i.exec(item.code)?.[1].toLowerCase();
      const camera = item.deviceKind === "camera";
      const Icon = camera ? Camera : board === "slave" ? CircuitBoard : Cpu;
      const name = board ? (board === "master" ? "ESP32 Master" : "ESP32 Slave") : displayName(item);
      const description = board === "master" ? tr("Điều phối WaterBench","WaterBench coordinator")
        : board === "slave" ? tr("Đọc cảm biến","Sensor reader")
        : item.code === "CAM_WATER_BEND" ? tr("Camera phân tích mẫu","Sample camera")
        : camera ? "Camera" : tr("Bộ điều khiển","Controller");
      const state = devicePresentation(item);
      return <button className="device" type="button" key={item.id} onClick={() => open({type:"devices",item,label:name})}>
        <b title={item.code}><i className="ico aqua"><Icon size={18}/></i>{name}</b>
        <span>{areaId ? description : areas.find(a => a.id === item.areaId)?.code}</span>
        <Badge text={t("dashboard.cards."+state.status)} tone={item.state === "online" ? "good"
          : ["error","offline"].includes(item.state) ? "bad" : "unknown"}/>
        <ChevronRight size={18} color="#64808b"/></button>;
    })}
    {data && (page > 1 || data.hasMore) && <div className="pages">
      <button disabled={page === 1} onClick={() => changePage(page-1)} aria-label={tr("Trước","Previous")}><ChevronLeft/></button>
      {page}<button disabled={!data.hasMore} onClick={() => changePage(page+1)} aria-label={tr("Sau","Next")}><ChevronRight/></button></div>}
    {areaId && <><SectionState query={ras} label={tr("Bơm RAS","RAS pumps")}/>
      <div className="ras"><Waves size={18}/><b>{tr("Bơm RAS","RAS pumps")}</b>
        {ras.data && !ras.data.equipment.length && <span>{tr("Chưa khai báo","Not registered")}</span>}
        <Link className="link" to={"/ras-management?farmingAreaId="+areaId}>{tr("Quản lý RAS","Manage RAS")}<ArrowUpRight size={15}/></Link>
      </div>
      {ras.data?.equipment.map(p => <div className="pump" key={p.id}>{describePump(p,tr).label}
        <Badge text={tr(...states[p.state])} tone={p.state === "on" ? "good" : p.state === "off" ? "unknown" : "hold"}/></div>)}
    </>}
  </section>;
}
Devices.propTypes = { ...shared, page: PropTypes.number, changePage: PropTypes.func };

export function Incidents({ overview, areaId, areas, tr, reload }) {
  const { data } = overview;
  return <div className="panel incidents" id="monitor-incidents" tabIndex={-1}>
    <div className="bar"><h2 id="monitor-heading"><ShieldAlert size={22}/>{tr("Sự cố cần kiểm tra","Incidents to check")}</h2>
      <Link className="link" to={"/alerts?from=monitoring&operationalOnly=true&farmingAreaId="+(areaId || "all")}>
        {tr("Xem tất cả","View all")}<ArrowUpRight size={16}/></Link></div>
    {!data && <SectionState query={overview}/>}
    {data && <DashboardAlerts overview={data} reload={reload} refreshing={overview.readOnly || overview.refreshing}
      renderPreview={(groups,select) => !groups.length ? <p className="empty">{data.operationalOpenAlerts === 0
        ? tr("Không có sự cố đang mở.","No open incidents.") : tr("Chưa tải được chi tiết.","Details unavailable.")}</p>
        : groups.map(g => {
          const code = areas.find(a => a.id === g.areaId)?.code;
          return <button key={g.kind+g.areaId} type="button" className="incident" onClick={e => select(e,g)}>
            <span className="alert" data-severity={g.severity}><span className="alertline">
              <i className="ico red"><TriangleAlert size={22}/></i><span><strong>{groupTitle(g.kind,tr)}</strong>
              <span className="alertsub">{g.count} {tr("cảnh báo","alerts")}{code && " · "+code}</span></span>
              <span className="critical">{g.severity === "Critical" ? tr("Nghiêm trọng","Critical")
                : g.severity === "Warning" ? tr("Cảnh báo","Warning") : tr("Thông tin","Info")}</span></span>
              <span className="counters"><span>{tr("Đã tiếp nhận","Acknowledged")} <b>{g.acknowledgedCount ?? "—"}</b></span>
                <span>{tr("Có thể tiếp nhận","Actionable")} <b>{g.acknowledgeableCount ?? "—"}</b></span></span></span>
            <span className="details">{tr("Xem chi tiết sự cố","View incident")} <ArrowRight size={16}/></span>
          </button>;
        })}/>}
  </div>;
}
Incidents.propTypes = { ...shared, reload: PropTypes.func };
