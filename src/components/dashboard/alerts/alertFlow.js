import { canReceive, labels } from "../../../pages/alertPolicy.js";
import { dashboardPath } from "../details/navigation.js";

export const kinds = {
  kiosk: ["Kiosk mất kết nối", "Kiosk disconnected"],
  waterbench: ["WaterBench mất kết nối", "WaterBench disconnected"],
  device: ["Thiết bị mất kết nối", "Device disconnected"],
  sensor: ["Sự cố cảm biến", "Sensor issue"],
  threshold: ["Thông số nước vượt ngưỡng", "Water outside limits"],
  tank: ["Cảnh báo mực nước", "Tank level alert"],
  camera: ["Sự cố camera và AI", "Camera and AI issues"],
  verify: ["Cần xác minh nguồn", "Verify source"],
  other: ["Cảnh báo vận hành", "Operational alerts"],
};

export const groupTitle = (kind, tr) => tr(...(Object.hasOwn(kinds, kind) ? kinds[kind] : kinds.other));
export const statusLabel = (status, tr) => tr(labels[status] ?? "—",
  status === "InProgress" ? "In progress" : status === "Active" ? "New" : status ?? "—");

export function groupSubtitle(group, tr) {
  if (group.kind === "verify") {
    return group.items?.length === group.count && group.items.every(i =>
      i.incidentType === "device_disconnect" && i.source?.verificationReason === "source_not_found")
      ? tr("Không tìm thấy thiết bị", "Device not found")
      : tr("Cần kiểm tra nguồn trong khu nuôi", "Check source assignment");
  }
  const counts = [
    [group.acknowledgeableCount, tr("Có thể tiếp nhận", "Can acknowledge")],
    [group.acknowledgedCount, tr("Đã tiếp nhận", "Acknowledged")],
    [group.inProgressCount, tr("Đang xử lý", "In progress")],
    [group.upstreamOfflineCount, tr("Kiosk mất kết nối", "Kiosk disconnected")],
  ];
  return counts.filter(([n]) => n > 0).map(([n, text]) =>
    n === group.count ? text : n + " " + text.toLowerCase()).join(" · ") || tr("Đang mở", "Open");
}

export function mayReceive(role, item) {
  return item?.canAcknowledge === true && !!item.source?.sourceKind && item.source.sourceKind !== "verify"
    && !item.source.verificationReason && !item.source.acknowledgeBlockedReason && canReceive(role, item);
}

export function canMonitor(item) {
  return !!item?.id && !!item.farmingAreaId && !!item.source?.sourceId &&
    item.source.navigationTarget === "monitoring" && item.source.sourceKind !== "verify"
    && !item.source.verificationReason && !item.requiresSourceVerification;
}

export function incidentPath(item, monitor = false, scopeId = "all", from = "dashboard") {
  const params = new URLSearchParams({ farmingAreaId: item.farmingAreaId || scopeId, alertId: item.id, from });
  return (monitor && canMonitor(item) ? "/monitoring?" : "/alerts?") + params;
}

export function returnPath(areaId, search) {
  const original = new URLSearchParams(search).get("farmingAreaId");
  return dashboardPath(original === "all" ? null : areaId, search);
}

export function sourceName(item, items, tr) {
  const { boardRole, sourceKind } = item.source ?? {};
  const suffix = " #" + item.id.slice(0, 8);
  if (sourceKind === "verify") return tr("Cảnh báo", "Alert") + suffix;
  if (!boardRole) return item.sourceLabel || tr("Cảnh báo", "Alert") + suffix;
  const same = items.filter(i => i.source?.boardRole === boardRole);
  const name = "WaterBench " + boardRole;
  if (same.length < 2) return name;
  return name + " " + (same.findIndex(i => i.id === item.id) + 1) + suffix;
}

export function incidentTime(value, date) {
  if (!value || !Number.isFinite(Date.parse(value))) return "—";
  return date(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) + " · " +
    date(value, { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function elapsed(start, end, tr) {
  const minutes = Math.floor((Date.parse(end) - Date.parse(start)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return "—";
  if (!minutes) return tr("Dưới 1 phút", "Under 1 minute");
  return [[Math.floor(minutes / 1440), tr("ngày", "d")], [Math.floor(minutes / 60) % 24, tr("giờ", "h")],
    [minutes % 60, tr("phút", "min")]].filter(([n]) => n).map(pair => pair.join(" ")).join(" ");
}

export function guidance(source, tr) {
  const { sourceKind: kind, sourceReasonCode: reason } = source ?? {};
  const network = tr("Kiểm tra kết nối mạng tại trại.", "Check the farm network.");
  const kiosk = tr("Kiểm tra trạng thái Kiosk.", "Check the kiosk status.");
  const device = kind === "waterbench" ? tr("Kiểm tra kết nối WaterBench.", "Check the WaterBench connection.")
    : tr("Kiểm tra kết nối thiết bị.", "Check the device connection.");
  const review = tr("Đối chiếu với tình trạng thực tế tại trại.", "Verify conditions at the farm.");
  if (kind === "verify") return {
    warning: [tr("Chưa xác minh được nguồn", "Unverified source"),
      tr("Cần xác minh thiết bị và khu nuôi trước khi tiếp nhận.", "Verify the source and area before acknowledging.")],
    steps: [tr("Đối chiếu mã cảnh báo với nhật ký tại trại.", "Check the alert against farm logs."),
      tr("Nhờ quản trị hệ thống xác minh thiết bị thuộc khu nuôi.", "Ask the system administrator to verify area assignment.")],
  };
  if (reason === "upstream_kiosk_offline") return {
    warning: [tr("Kiosk đang mất kết nối", "Kiosk disconnected"),
      tr("Chưa thể xác nhận trạng thái thực tế của thiết bị tại trại.", "The device state at the farm cannot be confirmed yet.")],
    steps: [kiosk, network, device],
  };
  if (reason === "waterbench_peer_offline") return {
    warning: [tr("WaterBench báo mất kết nối", "WaterBench reported a lost connection"),
      tr("Cần kiểm tra liên kết giữa Master và Slave.", "Check the link between Master and Slave.")],
    steps: [device, tr("Đối chiếu cặp Master và Slave của trạm.", "Verify the station's Master and Slave pair."), review],
  };
  const steps = {
    kiosk: [tr("Kiểm tra nguồn điện của Kiosk.", "Check kiosk power."), network, kiosk],
    waterbench: [device, kiosk, tr("Đối chiếu cấu hình trạm WaterBench.", "Verify the WaterBench configuration.")],
    device: [device, network, review],
    sensor: [tr("Kiểm tra tín hiệu cảm biến gần nhất.", "Check the last sensor signal."), device, review],
    threshold: [tr("Đối chiếu giá trị đo với ngưỡng của khu nuôi.", "Compare the reading with the area limits."), review],
    tank: [tr("Kiểm tra mực nước và tín hiệu phao.", "Check the water level and float signal."), review],
    camera: [tr("Kiểm tra hình ảnh và thời điểm chụp gần nhất.", "Review the most recent capture and time."), review],
  };
  return { steps: steps[kind] ?? [review, tr("Xem nhật ký cảnh báo.", "Check the alert log.")] };
}
