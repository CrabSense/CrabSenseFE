import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { Dialog } from "radix-ui";
import { ArrowUpRight, Bell, Box, ChevronRight, Info, X } from "lucide-react";
import SectionState from "../states/SectionState";
import EquipmentIcon from "./EquipmentIcon";
import { rasPath, signalTime, states } from "./rasEquipment";
import pumpImage from "./ras-pump.webp";
import styles from "./RasEquipmentOverview.module.css";

const reasons = {
  unlinked: ["Chưa gắn bộ điều khiển nên chưa thể xác nhận trạng thái bật/tắt.", "Link a controller to verify the output."],
  unmapped: ["Chưa chọn cổng theo dõi cho bơm.", "No observation port selected for this pump."],
  offline: ["Bộ điều khiển mất kết nối. Tín hiệu cuối chỉ dùng để đối chiếu.", "Controller offline. The last signal is historical."],
  stale: ["Tín hiệu đã quá hạn. Cần chờ dữ liệu mới.", "The last signal expired. Waiting for a new reading."],
  config_changed: ["Cổng theo dõi bị trùng hoặc cấu hình đã thay đổi. Kiểm tra trong Quản lý RAS.",
    "The port is shared or its configuration changed. Check RAS management."],
  unknown: ["Chưa có tín hiệu hợp lệ để xác nhận bật/tắt.", "No valid signal to confirm the output yet."],
  unavailable: ["Không thể xác minh bộ điều khiển trong khu nuôi này.", "Unable to verify the controller in this area."],
};
const connections = {
  online: ["Trực tuyến", "Online"], offline: states.offline, unknown: ["Chưa xác minh", "Unverified"],
  maintenance: ["Bảo trì", "Maintenance"], error: ["Lỗi thiết bị", "Device error"],
};

function RelatedAlerts({ ids, areaId, readOnly, tr }) {
  const title = tr("Cảnh báo liên quan", "Related alerts");
  const label = <><Bell size={19} aria-hidden="true" />{title}<b>{ids?.length ?? "—"}</b></>;
  if (!ids?.length || readOnly) return <div className={styles.alerts}>{label}</div>;
  return <details className={styles.alerts}>
    <summary>{label}<ChevronRight size={17} aria-hidden="true" /></summary>
    {ids.map((id, index) => <Link key={id} to={rasPath("alerts", areaId, id)}>
      {tr("Xem cảnh báo", "View alert")} {index + 1}<ArrowUpRight size={16} />
    </Link>)}
  </details>;
}

export default function RasPumpDrawer({ pump, trigger, close, areaCode, query, tr }) {
  const area = query.data.farmingAreaId;
  const confirmed = ["on", "off", "offline"].includes(pump.state);
  const reason = reasons[pump.state];
  const controller = [pump.controllerName, pump.controllerCode].filter(Boolean).join(" · ");
  const port = [pump.portCode, pump.channel && tr("Kênh ", "Channel ") + pump.channel].filter(Boolean).join(" · ");
  const connection = connections[pump.connectionStatus] ?? connections.unknown;
  return <Dialog.Root open onOpenChange={open => { if (!open) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.drawer} onCloseAutoFocus={event => {
        event.preventDefault();
        const target = trigger.isConnected ? trigger : document.getElementById("ras-overview-title");
        target?.focus({ preventScroll: true });
      }}>
        <header>
          <EquipmentIcon group={pump.group} />
          <div><Dialog.Title>{pump.title}</Dialog.Title>
            <Dialog.Description>{[areaCode, pump.tank].filter(Boolean).join(" · ")}</Dialog.Description></div>
          <Dialog.Close aria-label={tr("Đóng", "Close")}><X size={22} /></Dialog.Close>
        </header>
        <div className={styles.body}>
          <SectionState query={query} />
          <div className={styles.output}>
            <img src={pumpImage} alt={tr("Hình minh họa máy bơm", "Pump illustration")} />
            <div aria-live="polite">
              <h3>{tr("Trạng thái đầu ra", "Output status")}</h3>
              <strong data-kind={pump.state}>{confirmed ? tr(...states[pump.state]) : tr("Chưa xác nhận", "Unconfirmed")}</strong>
              {reason && <p><Info size={17} aria-hidden="true" />{tr(...reason)}</p>}
            </div>
          </div>
          <h3>{tr("Bộ điều khiển và tín hiệu", "Controller and signal")}</h3>
          <dl className={styles.rows}>
            <div><dt>{tr("Bộ điều khiển", "Controller")}</dt>
              <dd>{controller || (pump.state === "unlinked" ? <span>{tr(...states.unlinked)}</span> : tr(...connections.unknown))}</dd></div>
            <div><dt>{tr("Cổng theo dõi", "Observation port")}</dt>
              <dd>{port || (["unlinked", "unmapped"].includes(pump.state) ? tr("Chưa chọn", "Not selected") : "—")}</dd></div>
            <div><dt>{tr("Kết nối", "Connection")}</dt><dd data-kind={pump.connectionStatus}>{tr(...connection)}</dd></div>
            <div><dt>{tr("Tín hiệu cuối", "Last signal")}</dt><dd>{signalTime(pump.reportedAt)}</dd></div>
          </dl>
          <h3>{tr("Thông tin bơm", "Pump information")}</h3>
          <dl className={styles.rows}>
            <div><dt>{tr("Tên thiết bị", "Equipment name")}</dt><dd>{pump.label}</dd></div>
            <div><dt>{tr("Vị trí", "Location")}</dt><dd>{pump.tank}</dd></div>
          </dl>
          <RelatedAlerts ids={pump.relatedAlertIds} areaId={area} readOnly={query.readOnly} tr={tr} />
        </div>
        {!query.readOnly && <footer>
          <Link to={rasPath("simulation-3d", area)}><Box size={19} />{tr("Xem mô phỏng 3D", "View 3D simulation")}</Link>
          <Link to={rasPath("ras-management", area)}>{tr("Quản lý RAS", "Manage RAS")}<ArrowUpRight size={17} /></Link>
        </footer>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

const trType = PropTypes.func.isRequired;
RelatedAlerts.propTypes = { ids: PropTypes.array, areaId: PropTypes.string.isRequired, readOnly: PropTypes.bool, tr: trType };
RasPumpDrawer.propTypes = { pump: PropTypes.object.isRequired, trigger: PropTypes.object.isRequired,
  close: PropTypes.func.isRequired, areaCode: PropTypes.string, query: PropTypes.object.isRequired, tr: trType };
