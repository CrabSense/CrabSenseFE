import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { Dialog } from "radix-ui";
import { ArrowRight, ArrowUpRight, Bell, Box, ChevronRight, Monitor, X } from "lucide-react";
import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import dashboardService from "../../../services/dashboardService";
import SectionState from "../states/SectionState";
import ActivityIcon from "./ActivityIcon";
import { activityLinks, activityText, validateActivityDetail } from "./activities";
import styles from "./RecentActivities.module.css";

const sources = {
  system: ["Hệ thống", "System"], manual: ["Thủ công", "Manual"], auto: ["Tự động", "Automatic"],
  ai: ["AI", "AI"], allocation: ["Lịch sử thả cua", "Stocking history"],
  mortality: ["Phiếu ghi nhận cua chết", "Mortality record"], voucher: ["Phiếu thu hoạch", "Harvest voucher"],
  "harvest-assignment": ["Phân công thu hoạch", "Harvest assignment"],
};
const reasons = {
  waterbench_camera_failed: ["Không xác minh được ảnh", "Image verification failed"],
  waterbench_camera_stale: ["Quá hạn kiểm tra camera", "Camera check overdue"],
  waterbench_camera_unverified: ["Chưa có ảnh xác minh", "No verified image yet"],
  heartbeat_timeout: ["Quá hạn tín hiệu kết nối", "Heartbeat timeout"],
  status_changed: ["Thay đổi trạng thái kết nối", "Connection status changed"],
  upstream_kiosk_offline: ["Kiosk mất kết nối", "Kiosk offline"],
  waterbench_peer_offline: ["Mất liên lạc giữa các bộ WaterBench", "WaterBench peer offline"],
  device_error: ["Lỗi thiết bị", "Device error"],
};
const causes = {
  Unknown: ["Chưa xác định", "Unknown"], Disease: ["Bệnh", "Disease"], WaterQuality: ["Chất lượng nước", "Water quality"],
  Cannibalism: ["Ăn thịt lẫn nhau", "Cannibalism"], Temperature: ["Nhiệt độ", "Temperature"],
  Feeding: ["Cho ăn", "Feeding"], Handling: ["Vận chuyển hoặc xử lý", "Handling"], Other: ["Khác", "Other"],
};

function Connection({ status, tr }) {
  return <span className={styles.status} data-kind={status}>
    {status === "Online" ? tr("Trực tuyến", "Online") : tr("Mất kết nối", "Offline")}
  </span>;
}

function Fields({ title, rows }) {
  return <section className={styles.group}>
    <h3>{title}</h3>
    <dl>{rows.filter(([, value]) => value != null && value !== "" && value !== false).map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}

function Details({ data, format, links }) {
  const { tr, number, date } = format;
  const { activity: item, harvestItems, relatedAlertIds } = data;
  const { category } = item;
  const text = activityText(item, format);
  const device = category === "devices";
  const describe = (map, code) => Object.hasOwn(map, code) ? tr(...map[code]) : tr("Chưa xác định", "Unknown");
  const grams = value => value != null && number(value) + " g";
  const stamp = time => time && date(time) + " · " +
    date(time, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const area = [tr("Khu nuôi", "Area"), text.areas];
  const alertLabel = tr("Cảnh báo liên quan", "Related alerts");
  return <>
    {device ? <>
      <section className={styles.group}>
        <h3>{tr("Trạng thái tại thời điểm xảy ra", "Status at the time of the event")}</h3>
        <div className={styles.transition}>
          <Connection status={item.previousStatus} tr={tr} />
          <ArrowRight size={22} aria-label={tr("chuyển sang", "changed to")} />
          <Connection status={item.connectionStatus} tr={tr} />
        </div>
      </section>
      <Fields title={tr("Thông tin thiết bị", "Device information")} rows={[
        [tr("Tên thiết bị", "Device name"), text.device],
        [tr("Mã thiết bị", "Device code"), item.deviceCode],
        [tr("Loại thiết bị", "Device type"), item.deviceKind === "camera" ? "Camera" : tr("Bộ điều khiển", "Controller")],
        area,
      ]} />
    </> : <Fields title={tr("Thông tin hoạt động", "Activity information")} rows={[
      area, [tr("Dãy nuôi", "Row"), item.rowCode], [tr("Hộp nuôi", "Box"), text.boxes],
      [tr("Mã cua", "Crab"), item.crabCode || item.crabCodes?.join(", ")], [tr("Lô cua", "Lot"), item.lotCode],
      [tr("Phiếu thu hoạch", "Harvest voucher"), item.voucherCode], [tr("Số lượng", "Count"), text.quantity],
      [tr("Tổng khối lượng", "Total weight"), text.weight],
      [tr("Định lượng", "Quantity"), data.quantity != null && [number(data.quantity), data.unit].filter(Boolean).join(" ")],
      [category === "stocking" ? tr("Khối lượng ban đầu", "Initial weight") : tr("Khối lượng", "Weight"), grams(data.weightGram)],
      [tr("Trước khi lột", "Before molting"), grams(data.weightBeforeGram)],
      [tr("Sau khi lột", "After molting"), grams(data.weightAfterGram)],
      [tr("Thời điểm cua chết", "Time of death"), stamp(data.mortalityDate)],
      [tr("Nguyên nhân", "Cause"), data.cause && describe(causes, data.cause)],
    ]} />}
    {category === "harvest" && <section className={styles.group}>
      <h3>{tr("Cua đã thu hoạch", "Harvested crabs")}</h3>
      {data.dataStatus === "partial" && <p role="status" className={styles.message}>
        {tr("Chưa đủ thông tin hộp để hiển thị toàn bộ phiếu.", "Some voucher lines lack verified box information.")}
      </p>}
      {harvestItems.map((line, i) => <div className={styles.line} key={i}>
        <span>{[line.crabCode, line.lotCode].filter(Boolean).join(" · ")}<br />
          {links.lines?.[i] ? <Link to={links.lines[i]}>{line.boxCode} ↗</Link> : line.boxCode}
        </span><strong>{grams(line.weightGram)}</strong>
      </div>)}
    </section>}
    <Fields title={tr("Thông tin sự kiện", "Event information")} rows={[
      [tr("Ngày xảy ra", "Date"), text.day], [tr("Thời gian", "Time"), text.time + " (UTC+7)"],
      [tr("Nguồn ghi nhận", "Source"), describe(sources, data.source)],
      [tr("Lý do", "Reason"), device && describe(reasons, item.reasonCode)],
      [tr("Ghi nhận lúc", "Recorded at"), stamp(data.recordedAt)],
      [category === "mortality" ? tr("Người ghi nhận", "Recorded by") : tr("Người thực hiện", "Performed by"), data.actorName],
      [tr("Xác nhận lúc", "Confirmed at"), stamp(data.confirmedAt)],
      [tr("Người xác nhận", "Confirmed by"), data.confirmedByName],
    ]} />
    {device && (links.alerts?.length ? links.alerts.map((url, index) =>
      <Link className={styles.related} key={url} to={url}>
        <Bell size={18} />{alertLabel}{links.alerts.length > 1 && " " + (index + 1)}
        <span>{tr("Đang mở", "Open")}</span><ChevronRight size={18} />
      </Link>) : <div className={styles.related}>
        <Bell size={18} />{alertLabel}<span>{number(relatedAlertIds.length)} {tr("đang mở", "open")}</span>
      </div>)}
  </>;
}

export default function ActivityDrawer({ selection, areaId, format, readOnly, onClose }) {
  const { tr } = format;
  const { item, trigger, scope } = selection;
  const { search } = useLocation();
  const query = useDashboardQuery("activities", [areaId, "detail", item.category, item.id], async signal => {
    try {
      const result = await dashboardService.getActivityDetail(areaId, item.category, item.id, signal);
      return validateActivityDetail(result, areaId, item);
    } catch (error) {
      // A withdrawn record replaces the previous snapshot, even on automatic refresh.
      if (error.status === 404) return { missing: true, scopeVersion: scope };
      throw error;
    }
  });
  const { data } = query;
  const activity = data?.activity;
  const text = activity && activityText(activity, format);
  const links = activity && !readOnly && !query.readOnly ? activityLinks(data) : {};
  const state = { dashboardSearch: search };
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.drawer} onCloseAutoFocus={event => {
        event.preventDefault();
        if (trigger.isConnected) trigger.focus({ preventScroll: true });
      }}>
        <header>
          {activity && <ActivityIcon item={activity} />}
          <div>
            <Dialog.Title>{text?.title || tr("Chi tiết hoạt động", "Activity details")}</Dialog.Title>
            <Dialog.Description>{text ? [text.areas, text.device || activity.voucherCode || activity.crabCode]
              .filter(Boolean).join(" · ") : tr("Hoạt động gần đây", "Recent activity")}</Dialog.Description>
          </div>
          <Dialog.Close aria-label={tr("Đóng chi tiết", "Close details")}><X size={21} /></Dialog.Close>
        </header>
        <div className={styles.body}>
          <SectionState query={query} />
          {data?.missing && <p role="status" className={styles.message}>
            {tr("Hoạt động không còn khả dụng trong phạm vi này.", "This activity is no longer available in this scope.")}
          </p>}
          {activity && <Details data={data} format={format} links={links} />}
        </div>
        {(links.device || links.boxes) && <footer>
          {links.monitoring && <Link to={links.monitoring} state={state}>
            <Monitor size={17} />{tr("Xem giám sát", "Monitoring")}
          </Link>}
          <Link to={links.device || links.boxes} state={state}>
            {links.boxes && <Box size={17} />}
            {links.device ? tr("Xem thiết bị", "View device") : tr("Xem hộp nuôi", "View boxes")}
            <ArrowUpRight size={17} />
          </Link>
        </footer>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

Connection.propTypes = { status: PropTypes.string.isRequired, tr: PropTypes.func.isRequired };
Fields.propTypes = { title: PropTypes.string.isRequired, rows: PropTypes.array.isRequired };
Details.propTypes = { data: PropTypes.object.isRequired, format: PropTypes.object.isRequired, links: PropTypes.object.isRequired };
ActivityDrawer.propTypes = {
  selection: PropTypes.object.isRequired, areaId: PropTypes.string, format: PropTypes.object.isRequired,
  readOnly: PropTypes.bool, onClose: PropTypes.func.isRequired,
};
