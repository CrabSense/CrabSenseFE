import { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { Dialog } from "radix-ui";
import { ArrowUpRight, Bell, ChevronRight, Info, Layers, Radio, TriangleAlert, Warehouse, Wrench, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import useTranslation from "../../../hooks/useTranslation";
import useSelectedArea from "../../../hooks/useSelectedArea";
import { cardPath } from "../details/navigation";
import { groupTitle, statusLabel } from "../alerts/alertFlow";
import SectionState from "../states/SectionState";
import { deviceLabel, levelLabel } from "./areaStatus";
import useAreaStatusDetail from "./useAreaStatusDetail";
import styles from "./AreaStatus.module.css";

export default function AreaStatusDrawer({ selection, format, close, onRows, onParent, onReviews, returnState }) {
  const { areaId, rowId, trigger } = selection;
  const { tr, number, date } = format;
  const { t } = useTranslation();
  const { areas, setSelectedAreaId } = useSelectedArea();
  const navigate = useNavigate();
  const query = useAreaStatusDetail(areaId, rowId);
  const { data, readOnly } = query;
  const item = data?.item;
  const focus = useRef(null);
  const loaded = !!item;
  useEffect(() => {
    if (!loaded || !focus.current) return;
    focus.current.open = true;
    focus.current.scrollIntoView?.({ block: "nearest" });
  }, [loaded, selection.group]);
  const Icon = rowId ? Layers : Warehouse;
  const title = rowId ? tr("Chi tiết dãy nuôi", "Row details") : tr("Chi tiết khu nuôi", "Area details");
  const canNavigate = areas.some(a => a.id === areaId && a.isActive) && !readOnly;
  const row = (label, value) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>;
  const path = card => cardPath(card, areaId, rowId);
  const alerts = path("alerts") + "&operationalOnly=true";
  const link = (to, label, className, Arrow = ChevronRight) => readOnly
    ? <button type="button" className={className} disabled>{label}</button>
    : <Link className={className} to={to} state={returnState}>{label}<Arrow size={17} /></Link>;
  const moment = value => date(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const reasons = item && {
    critical: [tr("Cảnh báo nghiêm trọng", "Critical alerts"), item.criticalAlerts],
    alerts: [tr("Cảnh báo khác", "Other alerts"), item.openAlerts - item.criticalAlerts],
    verify: [tr("Cần xác minh nguồn", "Unverified sources"), item.unverifiedSourceAlerts],
    offline: [tr("Thiết bị mất kết nối", "Disconnected devices"), item.offlineDevices],
    error: [tr("Thiết bị lỗi", "Device errors"), item.errorDevices],
    maintenance: [tr("Thiết bị bảo trì", "Devices under maintenance"), item.maintenanceDevices],
    urgent: [tr("Nghi lột sắp hết hạn", "Reviews due soon"), item.urgentMoltingReviews],
  };
  function go(to) {
    setSelectedAreaId(areaId);
    navigate(to, { state: returnState });
  }
  return <Dialog.Root open onOpenChange={open => { if (!open) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.drawer} onCloseAutoFocus={event => {
        event.preventDefault();
        const target = trigger?.isConnected ? trigger : document.getElementById("dashboard-area-status");
        target?.focus({ preventScroll: true });
      }}>
        <header><Icon /><Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close aria-label={tr("Đóng", "Close")}><X size={22} /></Dialog.Close>
        </header>
        <Dialog.Description className="sr-only">{tr("Số liệu và vấn đề cần kiểm tra", "Counts and issues to check")}</Dialog.Description>
        <div className={styles.body} aria-busy={query.loading}>
          <SectionState query={query} />
          {data?.missing && <p role="status">{tr("Không tìm thấy khu hoặc dãy trong phạm vi hiện tại.",
            "Area or row no longer available in this scope.")}</p>}
          {item && <>
            <div className={styles.hero}>
              <div><Icon /></div>
              <div>
                <h3>{item.rowCode || item.areaCode}</h3>
                <div className={styles.pills}>
                  <span className={styles.level} data-level={item.isActive ? "normal" : "inactive"}>
                    {item.isActive ? tr("Đang hoạt động", "Active") : item.status === "Closed"
                      ? tr("Ngừng hoạt động", "Closed") : tr("Tạm ngưng", "Suspended")}
                  </span>
                  {item.attentionLevel !== "inactive" && <span className={styles.level} data-level={item.attentionLevel}>
                    {levelLabel(item, tr)}</span>}
                </div>
              </div>
            </div>
            {item.attentionReasons.some(code => reasons[code]) &&
              <section className={styles.warning} data-critical={item.criticalAlerts > 0}>
                <h4><TriangleAlert />{tr("Vấn đề cần chú ý", "Needs attention")}</h4>
                <dl>{item.attentionReasons.filter(code => reasons[code]).map(code =>
                  row(reasons[code][0], number(reasons[code][1])))}</dl>
              </section>}
            {rowId && data.areaOnlyOpenAlerts > 0 &&
              <button className={styles.parentNotice} type="button" disabled={readOnly} onClick={onParent}>
                {item.areaCode} · {number(data.areaOnlyOpenAlerts)} {tr("cảnh báo chung cho khu", "area-level alerts")}
                <ChevronRight size={16} />
              </button>}
            <section className={styles.info}>
              <h4><Info />{rowId ? tr("Thông tin dãy nuôi", "Row information") : tr("Thông tin khu nuôi", "Area information")}</h4>
              <dl>
                {rowId && row(tr("Khu nuôi", "Area"), item.areaCode)}
                {(rowId ? item.rowName : item.areaName) && row(rowId ? tr("Tên dãy", "Row name") : tr("Tên khu", "Area name"),
                  (rowId ? item.rowName : item.areaName) || "—")}
                {row(tr("Quản lý phụ trách", "Area managers"), data.assignedManagers.join(", ") || tr("Chưa phân công", "Unassigned"))}
                {!rowId && row(tr("Số dãy có hộp", "Rows with boxes"), number(item.rowCount - item.rowsWithoutBoxes) + "/" + number(item.rowCount))}
                {row(tr("Công suất hộp nuôi", "Box occupancy"), item.totalBoxes
                  ? number(item.occupiedBoxes) + "/" + number(item.totalBoxes) : tr("Chưa có hộp", "No boxes"))}
              </dl>
              {item.totalBoxes > 0 && <div className={styles.boxes}>
                <span>{number(item.availableBoxes)} {tr("sẵn sàng", "available")}</span>
                <span>{number(item.maintenanceBoxes)} {tr("bảo trì", "under maintenance")}</span>
                {item.otherUnavailableBoxes > 0 && <span>{number(item.otherUnavailableBoxes)} {tr("chưa khả dụng khác", "other unavailable")}</span>}
              </div>}
              {data.maintenanceBoxPreview.map(box =>
                <div key={box.id}>{link(path("boxes") + "&itemId=" + encodeURIComponent(box.id), <>
                  <Wrench size={17} />{box.code} · {box.rowCode}<b>{tr("Bảo trì", "Maintenance")}</b>
                </>, styles.maintenance)}</div>)}
              {item.maintenanceBoxes > data.maintenanceBoxPreview.length &&
                link(path("boxes") + "&state=unavailable", tr("Xem hộp chưa khả dụng", "View unavailable boxes"), styles.more)}
            </section>
            <section className={styles.block}>
              <h4><img src={import.meta.env.BASE_URL + "icons/crab-living.svg"} alt="" />{tr("Tình trạng cua", "Crab status")}</h4>
              <div className={styles.metrics}>
                <span>{tr("Đang nuôi", "Living")} <b>{number(item.livingCrabs)}</b></span>
                <button type="button" disabled={!canNavigate || !item.pendingMoltingReviews} onClick={() => onReviews(item)}>
                  {tr("Nghi lột", "Suspected")} <b>{number(item.pendingMoltingReviews)}</b>
                </button>
              </div>
              {item.livingCrabs > 0 && <div className={styles.metrics}>
                <span>{tr("Đã lột", "Molted")} <b>{number(item.moltedCrabs)}</b></span>
                <span>{tr("Chưa lột", "Not molted")} <b>{number(item.unmoltedCrabs)}</b></span>
              </div>}
              {item.urgentMoltingReviews > 0 && <button className={styles.more} disabled={!canNavigate}
                onClick={() => onReviews(item, "urgent")}>{tr("Xem ca sắp hết hạn", "View urgent reviews")} <ChevronRight size={16} /></button>}
            </section>
            <details className={styles.block} ref={selection.group === "alerts" ? focus : undefined}>
              <summary><Bell />{tr("Cảnh báo vận hành", "Operational alerts")}<ChevronRight /></summary>
              <dl>
                {row(tr("Nghiêm trọng", "Critical"), number(item.criticalAlerts))}
                {row(tr("Đang xử lý", "In progress"), number(item.inProgressAlerts))}
                {row(tr("Có thể tiếp nhận", "Can acknowledge"), number(item.acknowledgeableAlerts))}
              </dl>
              {data.alertPreview.map(a => <div key={a.id}>
                {link(alerts + "&alertId=" + encodeURIComponent(a.id), <span>{groupTitle(a.kind, tr)}
                  {a.sourceLabel && " · " + a.sourceLabel}<small>{statusLabel(a.status, tr)}</small></span>, styles.issue)}
              </div>)}
              {link(alerts, tr("Xem cảnh báo", "View alerts"), styles.more)}
            </details>
            <div className={styles.metrics}>
              <span><b>{number(item.openAlerts)}</b> {tr("đang mở", "open")}</span>
              <span><b>{number(item.acknowledgedAlerts)}</b> {tr("đã tiếp nhận", "acknowledged")}</span>
            </div>
            <details className={styles.block} ref={selection.group === "devices" ? focus : undefined}>
              <summary><Radio />{tr("Thiết bị IoT", "IoT devices")}<ChevronRight /></summary>
              {item.totalDevices > 0 ? <>
                <dl>
                  {row(tr("Mất kết nối", "Offline"), number(item.offlineDevices))}
                  {row(tr("Lỗi", "Error"), number(item.errorDevices))}
                  {row(tr("Bảo trì", "Maintenance"), number(item.maintenanceDevices))}
                </dl>
                {data.deviceIssues.map(device => <div key={device.id} className={styles.issue}>
                  <span>{device.deviceName || device.code}
                    <small>{t("dashboard.cards." + device.state)}
                      {device.reasonCode && " · " + t("dashboard.cards." + device.reasonCode)}</small>
                  </span>
                  {device.occurredAt && <time dateTime={device.occurredAt}>{moment(device.occurredAt)} · {date(device.occurredAt)}</time>}
                </div>)}
                {link(path("devices"), tr("Xem thiết bị IoT", "View devices"), styles.more)}
              </> : <p>{rowId ? tr("Chưa có thiết bị riêng của dãy", "No devices assigned to this row")
                : tr("Chưa có thiết bị IoT", "No IoT devices")}</p>}
            </details>
            <div className={styles.metrics}>
              <span><b>{deviceLabel(item, number)}</b> {tr("trực tuyến", "online")}</span>
              <span><b>{number(item.unknownDevices)}</b> {tr("chưa xác định", "unknown")}</span>
            </div>
            {canNavigate && <div className={styles.shortcuts}>
              <button type="button" onClick={() => go("/monitoring")}>{tr("Giám sát khu nuôi", "Monitor area")} <ArrowUpRight size={15} /></button>
              <button type="button" onClick={() => go("/farm-management")}>{tr("Quản lý trang trại", "Manage farm")} <ArrowUpRight size={15} /></button>
            </div>}
          </>}
        </div>
        {item && <footer>
          <button type="button" disabled={readOnly} onClick={rowId ? onParent : onRows}>
            {rowId ? tr("Xem chi tiết khu nuôi", "View area details") : tr("Xem các dãy nuôi", "View rows")} <ArrowUpRight size={17} />
          </button>
          {item.totalBoxes > 0 ? link(path("boxes"), rowId ? tr("Xem hộp trong dãy", "View row boxes")
            : tr("Xem hộp nuôi", "View boxes"), undefined, ArrowUpRight)
            : <button type="button" disabled>{tr("Chưa có hộp", "No boxes")}</button>}
        </footer>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

AreaStatusDrawer.propTypes = {
  selection: PropTypes.object.isRequired, format: PropTypes.object.isRequired, close: PropTypes.func.isRequired,
  onRows: PropTypes.func.isRequired, onParent: PropTypes.func.isRequired, onReviews: PropTypes.func.isRequired,
  returnState: PropTypes.object.isRequired,
};
