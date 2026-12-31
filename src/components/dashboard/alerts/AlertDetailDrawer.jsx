import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { Link } from "react-router-dom";
import {
  ArrowUpRight, Bell, Check, ChevronDown, CircleCheck, ClipboardCheck, Clock3, Cpu, TriangleAlert, X,
} from "lucide-react";
import useTranslation from "../../../hooks/useTranslation";
import { cardFormat } from "../stats/dashboardCards";
import { canMonitor, elapsed, groupTitle, guidance, incidentPath, incidentTime, sourceName, statusLabel } from "./alertFlow";
import styles from "./AlertDetailDrawer.module.css";

export default function AlertDetailDrawer({ group, area, item, icon: Icon, asOf, trigger, onClose, onSelect,
  canAct, busy, readOnly, onReceive, notice, returnState }) {
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const { date } = cardFormat(language);
  const { source = {} } = item;
  const verify = group.kind === "verify";
  const { warning, steps } = guidance(source, tr);
  const connection = {
    Online: tr("Trực tuyến", "Online"), Offline: tr("Mất kết nối", "Offline"),
    Maintenance: tr("Bảo trì", "Maintenance"), Error: tr("Lỗi", "Error"),
    Unknown: tr("Chưa xác định", "Unknown"),
  };
  const field = (label, value) => <div><dt>{label}</dt><dd>{value || "—"}</dd></div>;
  const timestamp = value => incidentTime(value, date);
  const lastSeen = source.lastSeenAt ?? item.lastSeenAt;
  const isBoard = group.kind === "waterbench";
  const scopeId = group.areaId || new URLSearchParams(returnState.dashboardSearch).get("farmingAreaId") || "all";
  const from = returnState.monitoringAreaId ? "monitoring" : "dashboard";
  const listParams = new URLSearchParams({ from, farmingAreaId: scopeId, sourceKind: group.kind });
  if (from === "monitoring") listParams.set("operationalOnly", "true");
  const station = source.stationLinked === true
    ? <span data-state="Online"><Check size={18} />{tr("Đã liên kết", "Linked")}</span>
    : source.stationLinked === false
      ? <span data-state="Warning">{tr("Chưa khớp cấu hình trạm", "Station configuration mismatch")}</span>
      : tr("Chưa xác định", "Unknown");

  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.drawer} onCloseAutoFocus={event => {
        event.preventDefault();
        trigger?.focus({ preventScroll: true });
      }}>
        <header>
          <Bell aria-hidden="true" />
          <Dialog.Title>{tr("Chi tiết cảnh báo", "Alert details")}</Dialog.Title>
          <Dialog.Close aria-label={tr("Đóng", "Close")}><X size={22} /></Dialog.Close>
        </header>
        <div className={styles.body}>
          <div className={styles.hero}>
            <span className={styles.symbol} data-level={verify ? "verify" : item.severity}><Icon size={32} /></span>
            <div>
              <Dialog.Description>{groupTitle(group.kind, tr)}</Dialog.Description>
              <div className={styles.badges}>
                <span data-level={item.severity}>{statusLabel(item.severity, tr)}</span>
                <span data-status={item.status}>{item.status === "Acknowledged" && <CircleCheck size={15} />}
                  {statusLabel(item.status, tr)}</span>
              </div>
            </div>
          </div>
          <label className={styles.selector}>
            {verify || !source.sourceId ? tr("Cảnh báo", "Alert") : tr("Thiết bị", "Device")}
            <span>
              <Cpu size={18} aria-hidden="true" />
              <select value={item.id} disabled={busy || group.items.length === 1} onChange={e => onSelect(e.target.value)}>
                {group.items.map(i => <option key={i.id} value={i.id}>{sourceName(i, group.items, tr)}</option>)}
              </select>
              {group.items.length > 1 && <ChevronDown size={17} aria-hidden="true" />}
            </span>
          </label>
          {group.count > group.items.length && <Link className={styles.more} to={"/alerts?" + listParams} state={returnState}>
            {tr("Xem đầy đủ nhóm", "View entire group")} ({group.count}) <ArrowUpRight size={15} /></Link>}
          <dl>
            {field(tr("Khu nuôi", "Area"), area?.code || area?.name)}
            {!verify && source.sourceStatus && field(tr("Kết nối", "Connection"),
              <span data-state={source.sourceStatus}>{connection[source.sourceStatus] ?? "—"}</span>)}
            {isBoard && field(tr("Trạm WaterBench", "WaterBench station"), station)}
            {verify && field(tr("Nguồn", "Source"), source.verificationReason === "source_not_found"
              ? tr("Không tìm thấy thiết bị", "Device not found") : tr("Chưa xác minh", "Unverified"))}
          </dl>
          <h3><Clock3 />{tr("Thời gian sự cố", "Incident timeline")}</h3>
          <dl>
            {!verify && (lastSeen || source.sourceStatus) && field(tr("Tín hiệu cuối", "Last signal"), timestamp(lastSeen))}
            {field(tr("Phát sinh", "Opened"), timestamp(item.createdAt))}
            {item.status !== "Active" && field(tr("Đã tiếp nhận", "Acknowledged"), timestamp(item.acknowledgedAt))}
            {item.status === "InProgress" && field(tr("Bắt đầu xử lý", "Processing started"), timestamp(item.processingStartedAt))}
            {field(tr("Thời gian đang mở", "Time open"), elapsed(item.createdAt, asOf, tr))}
          </dl>
          {warning && <div className={styles.warning}>
            <TriangleAlert aria-hidden="true" />
            <div><strong>{warning[0]}</strong><p>{warning[1]}</p></div>
          </div>}
          <h3><ClipboardCheck />{tr("Hướng dẫn kiểm tra", "Inspection guide")}</h3>
          <ol>{steps.map((step, index) => <li key={step}><span>{index + 1}</span>{step}</li>)}</ol>
        </div>
        <footer>
          {notice && <p role={notice.error ? "alert" : "status"}>{notice.message}</p>}
          {canAct && <button type="button" disabled={busy || readOnly} onClick={onReceive}>
            <CircleCheck size={18} />{busy ? tr("Đang gửi…", "Sending…") : tr("Tiếp nhận cảnh báo", "Acknowledge alert")}
          </button>}
          <div>
            {from !== "monitoring" && canMonitor(item) && <Link to={incidentPath(item, true)} state={returnState}>
              {tr("Xem giám sát", "View monitoring")} <ArrowUpRight size={17} /></Link>}
            <Link to={incidentPath(item, false, scopeId, from)} state={returnState}>
              {tr("Xem cảnh báo", "View alert")} <ArrowUpRight size={17} /></Link>
          </div>
        </footer>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

AlertDetailDrawer.propTypes = {
  group: PropTypes.object.isRequired, item: PropTypes.object.isRequired, area: PropTypes.object,
  icon: PropTypes.elementType.isRequired, asOf: PropTypes.string, trigger: PropTypes.object,
  onClose: PropTypes.func.isRequired, onSelect: PropTypes.func.isRequired, onReceive: PropTypes.func.isRequired,
  canAct: PropTypes.bool, busy: PropTypes.bool, readOnly: PropTypes.bool, notice: PropTypes.object,
  returnState: PropTypes.object.isRequired,
};
