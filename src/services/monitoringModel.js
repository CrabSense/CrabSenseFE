import { validCount } from "./monitoringInventory.js";

export const boxFilters = {
  occupied: ["Đang nuôi", "Occupied"], available: ["Sẵn sàng", "Available"],
  maintenance: ["Bảo trì", "Maintenance"], unavailable: ["Không khả dụng", "Unavailable"],
  alerts: ["Có cảnh báo", "With alerts"], review: ["Cần kiểm tra", "Needs review"],
};

export function boxStatus(box) {
  return box.reviewReason ? "review" : box.reasonCode === "maintenance" ? "maintenance" : box.state;
}

export function validateOverview(data) {
  const { totalBoxes, occupiedBoxes, availableBoxes, maintenanceBoxes, operationalOpenAlerts,
    acknowledgedAlerts, acknowledgeableAlerts, alertGroups } = data;
  if (![totalBoxes, occupiedBoxes, availableBoxes, operationalOpenAlerts, acknowledgedAlerts,
    acknowledgeableAlerts].every(validCount) || !Array.isArray(alertGroups) ||
    (maintenanceBoxes != null && !validCount(maintenanceBoxes)) ||
    occupiedBoxes + availableBoxes + (maintenanceBoxes ?? 0) > totalBoxes ||
    acknowledgedAlerts + acknowledgeableAlerts > operationalOpenAlerts ||
    alertGroups.some(g => !validCount(g?.count) || !g.items?.length || g.count < g.items.length))
    throw new Error("Invalid monitoring summary");
  return data;
}

export function splitLegacyPage(data, page) {
  if (data.page !== Math.ceil(page / 2) || data.pageSize !== 10) throw new Error("Unexpected page");
  const start = page % 2 ? 0 : 5;
  return { ...data, items: data.items.slice(start, start + 5), page, pageSize: 5, hasMore: data.totalCount > page * 5 };
}

export function validateBoxes(data, areas, page, modern) {
  const inScope = id => (!data.farmingAreaId || data.farmingAreaId === id) && areas.some(a => a.id === id);
  if (data.page !== page || data.pageSize !== 5 || !validCount(data.totalCount) || !Array.isArray(data.items) ||
      data.items.length !== Math.max(0, Math.min(5, data.totalCount - (page - 1) * 5)) ||
      !Array.isArray(data.rowOptions) || data.rowOptions.some(r => !inScope(r.areaId)) ||
      data.items.some(b => !b?.id || b.boxId !== b.id || !b.code || b.boxCapacity !== 1 || !inScope(b.areaId) ||
        !["occupied", "available", "unavailable"].includes(b.state) ||
        (modern && !validCount(b.boxAlertCount)) ||
        (!b.reviewReason && (b.state === "occupied") !== !!b.currentCrab)))
    throw new Error("Invalid box inventory");
  return data;
}

export function gateway(data, tr) {
  if (!data || !validCount(data.totalKiosks)) return ["—", "unknown"];
  const { totalKiosks: total, onlineKiosks: online, offlineKiosks: offline } = data;
  if (!validCount(online) || !validCount(offline) || online + offline > total) return ["—", "unknown"];
  if (total === 0) return [tr("Chưa khai báo", "Not registered"), "unknown"];
  if (total > 1) return [online + "/" + total + tr(" trực tuyến", " online"), online === total ? "good" : "hold"];
  if (online === 1) return [tr("Đã kết nối", "Connected"), "good"];
  if (offline === 1) return [tr("Mất kết nối", "Offline"), "bad"];
  return [tr("Chưa xác định", "Unknown"), "unknown"];
}

export function sensorState(metric, tr) {
  if (metric.current != null) {
    if (metric.assessment === "above" || metric.assessment === "below") return [tr("Ngoài ngưỡng", "Out of range"), "bad"];
    if (metric.assessment === "within") return [tr("Trong ngưỡng", "Within limits"), "good"];
    return [tr("Có dữ liệu", "Available"), "good"];
  }
  switch (metric.status) {
    case "stale": return [tr("Dữ liệu cũ", "Stale"), "hold"];
    case "invalid": case "error": return [tr("Không hợp lệ", "Invalid"), "bad"];
    case "disconnected": case "offline": return [tr("Mất kết nối", "Offline"), "bad"];
    case "ambiguous": case "unverified": return [tr("Cần xác minh", "Unverified"), "hold"];
    default: return [tr("Chưa có dữ liệu", "No data"), "unknown"];
  }
}
