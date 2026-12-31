import { cardStates } from "../details/navigation.js";

export const conditions = {
  Normal: ["Bình thường", "Normal"], Weak: ["Yếu", "Weak"], Problem: ["Có vấn đề", "Problem"],
  Premolt: ["Sắp lột", "Premolt"], Molting: ["Đang lột", "Molting"], Softshell: ["Cua mềm", "Softshell"],
};
export const reasons = ["maintenance", "held", "inactiveArea", "inactiveRow", "notReady"];
export const reviewLabels = {
  duplicate: ["Có nhiều cua hoặc lượt phân bổ trùng nhau.", "Multiple crabs or overlapping assignments."],
  allocationMismatch: ["Vị trí cua và lượt phân bổ đang mở chưa khớp.", "Current location and assignment differ."],
  boxMismatch: ["Trạng thái hộp và thông tin cua chưa khớp.", "Box state and occupancy differ."],
  pendingDeath: ["Có hồ sơ cũ chờ xác nhận cua chết. Hộp vẫn đang được sử dụng.",
    "A mortality report is pending. The box is still in use."],
};
export const emptyFilters = { rowId: "", state: "", search: "", reason: "", crabLotId: "", condition: "" };
export const isFiltered = filters => Object.keys(emptyFilters).some(key => filters[key]);
export const inventorySearch = (card, tr) => card === "boxes" ? tr("Tìm mã hộp, mã cua…", "Find box or crab…")
  : tr("Tìm mã cua, hộp, lô…", "Find crab, box or lot…");

export function validInventoryDetail(data, selected, areaId, areas) {
  const item = data?.item;
  const crab = item?.currentCrab;
  const boxes = selected.card === "boxes";
  if (!item || item.id !== selected.id || !item.code || !item.boxId || !item.rowId ||
      (data.farmingAreaId ?? null) !== areaId || !areas.some(a => a.id === item.areaId) ||
      (areaId && item.areaId !== areaId) || !Number.isFinite(Date.parse(data.asOfUtc)) ||
      !cardStates[selected.card]?.includes(item.state) ||
      (item.reviewReason && !Object.hasOwn(reviewLabels, item.reviewReason))) return false;
  if (crab && (!crab.id || !crab.code || typeof crab.molted !== "boolean" ||
      !Number.isFinite(Date.parse(crab.stockedAt)))) return false;
  if (boxes) {
    if (item.boxCapacity !== 1 || item.boxId !== item.id || (item.state !== "occupied" && crab) ||
        (item.state === "occupied" && !crab && !item.reviewReason)) return false;
  } else if (!crab || crab.id !== item.id || crab.code !== item.code || !item.boxCode ||
      crab.molted !== (item.state === "molted")) return false;
  return Array.isArray(data.history) && data.history.every(h => h?.boxCode && h.crabCode &&
    (boxes ? h.boxCode : h.crabCode) === item.code && Number.isFinite(Date.parse(h.startTime)) &&
    (h.endTime == null || Number.isFinite(Date.parse(h.endTime))));
}

export function matchesOverview(data, card, overview) {
  if (!overview) return true;
  const counts = data.stateCounts;
  if (card === "boxes") return data.totalCount === overview.totalBoxes &&
    (counts.occupied ?? 0) === overview.occupiedBoxes && (counts.available ?? 0) === overview.availableBoxes;
  return data.totalCount === overview.livingCrabs && (counts.molted ?? 0) === overview.moltedCrabs;
}
