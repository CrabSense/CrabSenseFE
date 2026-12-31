import { useRef } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Dialog } from "radix-ui";
import { ArrowUpRight, X } from "lucide-react";
import { useDashboardQuery } from "../../hooks/useDashboardRefresh";
import { getDetail } from "../../services/monitoringService";
import { boxFilters, boxStatus, sensorState } from "../../services/monitoringModel";
import { devicePresentation } from "../dashboard/stats/dashboardCards";
import { thresholdText } from "../dashboard/water/waterQuality";
import SectionState from "../dashboard/states/SectionState";

const reviews = {
  duplicate: ["Trùng phân bổ cua", "Duplicate occupancy"],
  pendingDeath: ["Chờ xác nhận cua chết", "Pending mortality review"],
  allocationMismatch: ["Phân bổ chưa khớp", "Assignment mismatch"],
  boxMismatch: ["Trạng thái hộp chưa khớp", "Box status mismatch"],
};

export default function MonitoringDrawer({ scope, target, close, water, devices }) {
  const { tr, t, format, areas, areaId, modern } = scope;
  const { type, item, label } = target;
  const sensor = type === "water", box = type === "boxes";
  const trigger = useRef(document.activeElement);
  const detail = useDashboardQuery("monitorDetail", [areaId, type, item.id, modern],
    signal => getDetail(scope, target, signal), { enabled: !sensor && (modern || box), interval: box ? 30000 : 10000 });
  const query = sensor ? water : !modern && !box ? devices : detail;
  const row = sensor ? water.data?.metrics.find(m => m.kind === item.kind && m.sourceId === item.sourceId)
    : !modern && !box ? devices.data?.items.find(d => d.id === item.id) : detail.data?.item;
  const actualArea = sensor ? areaId : item.areaId;
  const area = areas.find(a => a.id === actualArea);
  const related = sensor ? row?.relatedAlertIds : detail.data?.relatedAlertIds;
  const device = row && !sensor && !box ? devicePresentation(row) : null;
  const crab = row && box && !row.reviewReason && row.currentCrab;
  const field = (key, value) => <div><dt>{key}</dt><dd>{value ?? "—"}</dd></div>;
  const path = (page, params = {}) => "/" + page + "?" + new URLSearchParams({ farmingAreaId:actualArea, ...params });
  return <Dialog.Root open onOpenChange={shown => { if (!shown) close(); }}>
    <Dialog.Portal><Dialog.Overlay className="monitor-overlay"/>
      <Dialog.Content className="monitor-drawer" onCloseAutoFocus={event => {
        event.preventDefault(); trigger.current?.focus();
      }}>
        <div className="drawer-heading">
          <Dialog.Title>{label}</Dialog.Title>
          <Dialog.Close aria-label={tr("Đóng","Close")}><X size={22}/></Dialog.Close>
        </div>
        <Dialog.Description>{area?.code} · {area?.name}</Dialog.Description>
        <SectionState query={query}/>
        {query.data && !row && <p role="alert">{tr("Nguồn dữ liệu đã thay đổi.","Source changed.")}</p>}
        {row && <>
          {sensor && <><h3>{tr("Thông tin cảm biến","Sensor reading")}</h3><dl>
            {field(tr("Giá trị","Reading"),row.current == null ? "—" : format.value(row.current)+(row.kind === "ph" ? "" : " "+row.unit))}
            {field(tr("Trạng thái","Status"),sensorState(row,tr)[0])}
            {field(tr("Nguồn đo","Source"),row.sensorCode || (row.source === "waterbench" ? "WaterBench · ESP32 Slave" : "RAS"))}
            {field(tr("Thời gian đo","Measured"),format.precise(row.measuredAt ?? row.lastValidMeasuredAt))}
            {field(tr("Thời gian nhận","Received"),format.precise(row.lastReceivedAt))}
            {field(tr("Ngưỡng","Limits"),thresholdText(row,format) || "—")}
          </dl></>}
          {device && <><h3>{tr("Thông tin thiết bị","Device details")}</h3><dl>
            {field(tr("Mã thiết bị","Device code"),row.code)}
            {field(tr("Tên thiết bị","Device name"),row.deviceName)}
            {field(tr("Loại","Type"),row.deviceKind === "camera" ? "Camera" : tr("Bộ điều khiển","Controller"))}
            {field(tr("Kết nối","Connection"),t("dashboard.cards."+device.status))}
            {field(tr("Tín hiệu gần nhất","Last signal"),format.precise(row.occurredAt))}
            {device.camera && field(tr("Kiểm tra camera","Camera probe"),format.precise(row.cameraProbedAt))}
            {device.note && field(tr("Ghi chú","Notes"),t("dashboard.cards."+device.note))}
          </dl></>}
          {box && <><h3>{tr("Thông tin hộp","Box details")}</h3><dl>
            {field(tr("Dãy nuôi","Row"),row.rowName || row.rowCode)}
            {field(tr("Trạng thái","Status"),tr(...boxFilters[boxStatus(row)]))}
            {row.reviewReason && field(tr("Cần xác minh","Review"),tr(...(reviews[row.reviewReason] || boxFilters.review)))}
            {field(tr("Sức chứa","Capacity"),tr("1 con","1 crab"))}
            {field(tr("Hoạt động gần nhất","Last operation"),format.precise(detail.data.lastOperationAt))}
          </dl><h3>{tr("Cua hiện tại","Current crab")}</h3>
          {crab ? <dl>{field(tr("Mã cua","Crab code"),crab.code)}
            {field(tr("Lô cua","Lot"),crab.lotCode)}
            {field(tr("Ngày thả","Stocked"),format.precise(crab.stockedAt))}
            {field(tr("Khối lượng","Weight"),crab.weightGram != null ? format.value(crab.weightGram)+" g" : "—")}
            {field(tr("Lột xác","Molt"),crab.molted ? tr("Đã lột","Molted") : tr("Chưa ghi nhận","Unrecorded"))}
          </dl> : <p>{row.reviewReason ? tr("Cần kiểm tra phân bổ cua.","Verify occupancy.") : tr("Chưa có cua trong hộp.","No resident crab.")}</p>}</>}
          <h3>{tr("Cảnh báo liên quan","Related alerts")}</h3>
          {Array.isArray(related) ? related.length ? related.map((id,i) => <Link key={id}
            state={{monitoringAreaId:areaId || "all"}} to={path("alerts",{alertId:id,from:"monitoring",operationalOnly:true})}>
            {tr("Xem cảnh báo","View alert")} {i+1} <ArrowUpRight size={16}/></Link>)
            : <p>{tr("Không có cảnh báo liên quan.","No linked alerts.")}</p> : <p>—</p>}
          {box && <Link to={path("farm-management",{rowId:row.rowId,search:row.code})}>
            {tr("Xem quản lý hộp nuôi","Manage boxes")} <ArrowUpRight size={16}/></Link>}
          {sensor && <Link to={path("water-bench",{waterMetric:row.kind})}>
            {tr("Xem lịch sử tại Phân tích nước","Water analysis history")} <ArrowUpRight size={16}/></Link>}
        </>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
MonitoringDrawer.propTypes = { scope:PropTypes.object.isRequired, target:PropTypes.object.isRequired,
  close:PropTypes.func.isRequired, water:PropTypes.object.isRequired, devices:PropTypes.object.isRequired };
