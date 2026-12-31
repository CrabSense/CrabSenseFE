export const PREVIEW_SIZE = 6;
export const PAGE_SIZE = 20;

const count = value => Number.isSafeInteger(value) && value >= 0;
const metrics = [
  "rowCount", "totalBoxes", "occupiedBoxes", "availableBoxes", "maintenanceBoxes", "otherUnavailableBoxes",
  "livingCrabs", "moltedCrabs", "unmoltedCrabs", "pendingMoltingReviews", "urgentMoltingReviews",
  "openAlerts", "criticalAlerts", "unverifiedSourceAlerts", "totalDevices", "onlineDevices",
  "offlineDevices", "maintenanceDevices", "unknownDevices", "errorDevices",
];

function validItem(item) {
  return item?.areaId && item.areaCode && typeof item.isActive === "boolean"
    && metrics.every(field => count(item[field]))
    && (item.attentionLevel == null || validOperationalCounts(item))
    && item.occupiedBoxes + item.availableBoxes + item.maintenanceBoxes + item.otherUnavailableBoxes === item.totalBoxes
    && item.moltedCrabs + item.unmoltedCrabs === item.livingCrabs
    && item.onlineDevices + item.offlineDevices + item.maintenanceDevices + item.unknownDevices + item.errorDevices === item.totalDevices
    && item.criticalAlerts <= item.openAlerts && item.unverifiedSourceAlerts <= item.openAlerts
    && item.urgentMoltingReviews <= item.pendingMoltingReviews
    && (!item.totalBoxes || (Number.isFinite(item.occupancyRate) && item.occupancyRate >= 0 && item.occupancyRate <= 100));
}

export function validAreaPage(data, areaId, page, size) {
  if (!data || data.page !== page || data.pageSize !== size || !Number.isFinite(Date.parse(data.asOfUtc))
    || ![data.totalCount, data.activeAreas, data.areasWithAlerts, data.rowsWithBoxes, data.availableBoxes,
      data.maintenanceBoxes, data.areaOnlyOpenAlerts, data.areaOnlyDevices, data.areaOnlyOfflineDevices,
      data.areaOnlyMaintenanceDevices, data.areaOnlyErrorDevices, data.areaOnlyUnknownDevices].every(count)
    || data.areaOnlyOfflineDevices + data.areaOnlyUnknownDevices + data.areaOnlyErrorDevices + data.areaOnlyMaintenanceDevices > data.areaOnlyDevices
    || !Array.isArray(data.items)
    || data.items.length !== Math.min(size, Math.max(0, data.totalCount - (page - 1) * size))) return false;
  if (areaId ? !validItem(data.selectedArea) || data.selectedArea.areaId !== areaId
    || data.selectedArea.rowId || data.selectedArea.rowCount !== data.totalCount : data.selectedArea != null) return false;
  return data.items.every(item => validItem(item) && (areaId
    ? item.areaId === areaId && item.rowId && item.rowCode
    : !item.rowId))
    && new Set(data.items.map(item => item.rowId || item.areaId)).size === data.items.length;
}

export function rowState(item) {
  if (!item.isActive) return item.status === "Closed" ? "closed" : "inactive";
  if (!item.totalBoxes) return "empty";
  if (item.maintenanceBoxes) return "maintenance";
  if (item.occupiedBoxes) return "occupied";
  return item.availableBoxes ? "ready" : "unavailable";
}

export function deviceLabel(item, number) {
  return item.totalDevices ? number(item.onlineDevices) + "/" + number(item.totalDevices) : "—";
}

export const levels = {
  critical: ["Nghiêm trọng", "Critical"],
  attention: ["Cần chú ý", "Attention"],
  review: ["Chờ kiểm tra", "Review"],
  unknown: ["Chưa đủ dữ liệu", "Unverified"],
  normal: ["Bình thường", "Normal"],
  inactive: ["Tạm ngưng", "Suspended"],
};

export function levelLabel(item, tr) {
  if (item.attentionLevel === "unknown" && !item.totalDevices) return tr("Chưa có IoT", "No IoT");
  if (item.attentionLevel === "inactive" && item.status === "Closed") return tr("Ngừng hoạt động", "Closed");
  return tr(...(levels[item.attentionLevel] || levels.unknown));
}

function validOperationalCounts(item) {
  return Object.hasOwn(levels, item.attentionLevel) && Array.isArray(item.attentionReasons)
    && item.operationalOpenAlerts === item.openAlerts
    && [item.rowsWithoutBoxes, item.acknowledgedAlerts, item.inProgressAlerts, item.acknowledgeableAlerts].every(count)
    && item.rowsWithoutBoxes <= item.rowCount
    && item.acknowledgedAlerts + item.inProgressAlerts + item.acknowledgeableAlerts <= item.openAlerts
    && (item.criticalAlerts > 0) === (item.attentionLevel === "critical");
}

export function validAreaDetail(data, areaId, rowId) {
  const item = data?.item;
  if (!validItem(item) || !validOperationalCounts(item) || data.farmingAreaId !== areaId || item.areaId !== areaId ||
      (item.rowId ?? null) !== (rowId ?? null) || (rowId && !item.rowCode) ||
      !Number.isFinite(Date.parse(data.asOfUtc)) || !count(data.areaOnlyDevices) || !count(data.areaOnlyOpenAlerts) ||
      !Array.isArray(data.assignedManagers) || !data.assignedManagers.every(name => typeof name === "string")) return false;
  const preview = (list, total, check) => Array.isArray(list) && list.length <= total &&
    new Set(list.map(i => i?.id)).size === list.length && list.every(i => i?.id && i.areaId === areaId &&
      (!rowId || i.rowId === rowId) && check(i));
  return preview(data.maintenanceBoxPreview, item.maintenanceBoxes, b => b.code && b.rowId && b.reasonCode === "maintenance")
    && preview(data.deviceIssues, item.totalDevices - item.onlineDevices,
      d => ["error", "maintenance", "offline", "unknown"].includes(d.state))
    && preview(data.alertPreview, item.openAlerts, a => a.kind && a.kind !== "molting" &&
      ["Active", "Acknowledged", "InProgress"].includes(a.status));
}
