import PropTypes from "prop-types";
import { ChevronRight, TriangleAlert, Warehouse, Layers } from "lucide-react";
import { deviceLabel, rowState, levelLabel } from "./areaStatus";
import styles from "./AreaStatus.module.css";

export default function AreaStatusTable({ data, onOpen, onReviews, format, selection }) {
  const { tr, number, percent } = format;
  const rows = !!data.selectedArea;
  const Icon = rows ? Layers : Warehouse;
  const hasDevices = !rows || data.selectedArea.totalDevices > data.areaOnlyDevices;
  const showAlerts = !rows || data.selectedArea.openAlerts > data.areaOnlyOpenAlerts;
  const labels = {
    inactive: tr("Tạm ngưng", "Suspended"), closed: tr("Ngừng hoạt động", "Closed"),
    empty: tr("Chưa có hộp", "No boxes"), maintenance: tr("Có hộp bảo trì", "Under maintenance"),
    occupied: tr("Đang nuôi", "In use"), ready: tr("Sẵn sàng", "Ready"),
    unavailable: tr("Chưa sẵn sàng", "Unavailable"),
  };
  const columns = [
    ["code", rows ? tr("Dãy nuôi", "Row") : tr("Khu nuôi", "Area")],
    !rows && ["rows", tr("Dãy", "Rows")],
    ["crabs", tr("Cua", "Crabs")],
    ["boxes", tr("Công suất hộp", "Box occupancy")],
    ["ready", tr("Sẵn sàng", "Available")],
    rows && ["maintenance", tr("Bảo trì", "Maintenance")],
    ["molting", tr("Nghi lột", "Suspected molts")],
    showAlerts && ["alerts", tr("Cảnh báo", "Alerts")],
    hasDevices && ["devices", "IoT"],
    !rows && ["level", tr("Mức độ", "Attention")],
    rows && ["status", tr("Trạng thái", "Status")],
  ].filter(Boolean);

  function cell(key, item) {
    const id = item.rowCode || item.areaCode;
    switch (key) {
      case "code": return <button type="button" className={styles.open} aria-haspopup="dialog"
        aria-label={tr("Xem chi tiết ", "View details for ") + id}
        onClick={event => onOpen(item, event.currentTarget)}>
        <Icon size={19} aria-hidden="true" />
        <span>{id}{!item.isActive && <small>{labels[rowState(item)]}</small>}</span>
      </button>;
      case "rows": return number(item.rowCount);
      case "crabs": return number(item.livingCrabs);
      case "boxes": return item.totalBoxes ? <div className={styles.capacity} title={percent(item.occupancyRate)}>
        <span>{number(item.occupiedBoxes)}/{number(item.totalBoxes)}</span>
        <span className={styles.track} aria-hidden="true"><span style={{ width: item.occupancyRate + "%" }} /></span>
      </div> : "—";
      case "ready": return number(item.availableBoxes);
      case "maintenance": return <span data-tone={item.maintenanceBoxes ? "warn" : undefined}>{number(item.maintenanceBoxes)}</span>;
      case "molting": return item.pendingMoltingReviews && onReviews && (rows || item.isActive) ? <button type="button"
        className={styles.badge} data-tone={item.urgentMoltingReviews ? "danger" : "warn"}
        aria-label={tr("Xem cua nghi lột tại ", "View suspected molts in ") + id}
        onClick={() => onReviews(item)}>{number(item.pendingMoltingReviews)}</button> : <span className={styles.badge}
        data-tone={item.urgentMoltingReviews ? "danger" : item.pendingMoltingReviews ? "warn" : undefined}>
        {number(item.pendingMoltingReviews)}</span>;
      case "alerts": return item.openAlerts ? <button type="button" className={styles.badge}
        aria-label={tr("Xem cảnh báo ", "View alerts for ") + id} aria-haspopup="dialog"
        onClick={e => onOpen(item, e.currentTarget, "alerts")}
        data-tone={item.criticalAlerts ? "danger" : "warn"}>
        <TriangleAlert size={16} aria-hidden="true" />{number(item.openAlerts)}</button> : "0";
      case "devices": return item.totalDevices ? <button type="button" className={styles.device}
        aria-label={tr("Xem thiết bị ", "View devices for ") + id} aria-haspopup="dialog"
        onClick={e => onOpen(item, e.currentTarget, "devices")}
        data-tone={item.offlineDevices || item.errorDevices ? "danger" : item.onlineDevices === item.totalDevices ? "ok" : "warn"}>
        {deviceLabel(item, number)}</button> : "—";
      case "level": return <span className={styles.level} data-level={item.attentionLevel}>{levelLabel(item, tr)}</span>;
      case "status": return <span data-tone={item.maintenanceBoxes ? "warn" : item.availableBoxes ? "ok" : undefined}>
        {labels[rowState(item)]}</span>;
    }
  }

  return <table className={styles.table} aria-label={rows ? tr("Tình trạng dãy nuôi", "Row status") : tr("Tình trạng khu nuôi", "Area status")}>
    <thead><tr>{columns.map(([key, label]) =>
      <th key={key} scope="col" data-field={key}>{label}</th>)}</tr></thead>
    <tbody>{data.items.map(item => <tr key={item.rowId || item.areaId}
      data-selected={selection?.areaId === item.areaId && (selection.rowId ?? null) === (item.rowId ?? null)}>
      {columns.map(([key, label], index) =>
        <td data-field={key} data-label={label} key={key}>
          {cell(key, item)}
          {index === columns.length - 1 && <ChevronRight className={styles.next} size={18} aria-hidden="true" />}
        </td>)}
    </tr>)}</tbody>
  </table>;
}

AreaStatusTable.propTypes = {
  onReviews: PropTypes.func, selection: PropTypes.object,
  data: PropTypes.object.isRequired, format: PropTypes.object.isRequired, onOpen: PropTypes.func.isRequired,
};
