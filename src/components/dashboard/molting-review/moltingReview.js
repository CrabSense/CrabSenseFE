const MINUTE = 60_000;
export const PREVIEW_SIZE = 5;
export const PAGE_SIZE = 20;

export function reviewClock(deadline, now, urgentMinutes) {
  const ms = Date.parse(deadline) - now;
  if (!Number.isFinite(ms)) return { text: "—", tone: "unknown" };
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  const text = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, "0")).join(":");
  const tone = ms <= 0 ? "expired" : ms <= urgentMinutes * MINUTE ? "urgent"
    : ms <= 60 * MINUTE ? "soon" : "normal";
  return { text, tone };
}

export const filters = {
  pending: ["Chờ xác nhận", "Pending"],
  urgent: ["Sắp hết hạn", "Due soon"],
  expiredToday: ["Hết hạn hôm nay", "Expired today"],
  reviewedToday: ["Đã xử lý hôm nay", "Reviewed today"],
  unverified: ["Cần xác minh", "Needs verification"],
};

const states = {
  pending: ["Pending"], urgent: ["Pending"], expiredToday: ["Expired"],
  reviewedToday: ["Confirmed", "Rejected"], unverified: ["Unverified"],
};

export function totals(data) {
  return { pending: data.pendingCount, urgent: data.urgentCount, expiredToday: data.expiredTodayCount,
    reviewedToday: data.reviewedTodayCount, unverified: data.unverifiedCount };
}

const count = n => Number.isSafeInteger(n) && n >= 0;
const timestamp = value => Number.isFinite(Date.parse(value));

export function validReviewPage(data, areaId, filter = "pending", rowId = null) {
  if (!data || !Object.hasOwn(states, filter) || !timestamp(data.asOfUtc) || !Array.isArray(data.items)
      || (data.filter ?? "pending") !== filter || (data.rowId ?? null) !== rowId) return false;
  const counts = totals(data);
  // Compatibility with the original five-row overview while the API rolls out.
  if (!data.filter && data.reviewedTodayCount === undefined) delete counts.reviewedToday;
  const total = counts[filter];
  return Object.values(counts).every(count) && count(total)
    && counts.urgent <= counts.pending && data.items.length <= total
    && data.urgentThresholdMinutes > 0 && data.pageSize > 0 && data.page > 0
    && (!data.filter || data.totalCount === total &&
      data.items.length === Math.min(data.pageSize, Math.max(0, total - (data.page - 1) * data.pageSize)))
    && new Set(data.items.map(i => i?.alertId)).size === data.items.length
    && data.items.every(item => item?.alertId && item.areaId && (!areaId || item.areaId === areaId)
      && (!rowId || item.rowId === rowId) && timestamp(item.reviewExpiresAt)
      && states[filter].includes(item.reviewStatus ?? "Pending")
      && (item.reviewStatus && item.reviewStatus !== "Pending" || item.boxId && item.crabId));
}

export function validDetail(data, alertId, areaId) {
  const i = data?.item;
  return !!i && i.alertId === alertId && !!areaId && i.areaId === areaId
    && Array.isArray(data.managers) && data.urgentThresholdMinutes > 0 && timestamp(data.asOfUtc)
    && timestamp(i.reviewExpiresAt) && timestamp(i.firstDetectedAt)
    && ["Pending", "Expired", "Confirmed", "Rejected", "BoxEmptied", "Superseded", "Closed", "Unverified"].includes(i.reviewStatus)
    && (i.reviewStatus !== "Pending" || !!i.crabId && !!i.boxId && !i.requiresVerification);
}

export function outcome(item, tr) {
  const labels = {
    Pending: filters.pending, Expired: ["Hết hạn", "Expired"],
    Confirmed: item.confirmedCondition === "softshell" ? ["Cua lột mềm", "Softshell"]
      : item.confirmedCondition === "molting" ? ["Đang lột", "Molting"] : ["Đã xác nhận", "Confirmed"],
    Rejected: ["AI báo sai", "False positive"], BoxEmptied: ["Hộp đã trống", "Box emptied"],
    Superseded: ["Đã đổi cua", "Occupant changed"], Closed: ["Đã đóng", "Closed"], Unverified: filters.unverified,
  };
  return tr(...(labels[item.reviewStatus] ?? filters.unverified));
}

export function targetPath(item, card) {
  const box = card === "boxes";
  if (!item?.areaId || !item.boxId || item.requiresVerification || item.reviewStatus === "Unverified"
      || (!box && (card !== "crabs" || !item.crabId || !item.canViewCrab))) return null;
  const params = new URLSearchParams({ farmingAreaId: item.areaId, itemId: box ? item.boxId : item.crabId });
  return "/dashboard/cards/" + card + "?" + params;
}

export function liveReviewPage(data, now) {
  const counts = totals(data);
  if (!["pending", "urgent"].includes(data.filter ?? "pending")) return { ...counts, items: data.items };
  const urgentMs = data.urgentThresholdMinutes * MINUTE;
  const start = Date.parse(data.asOfUtc);
  const items = data.items.filter(item => Date.parse(item.reviewExpiresAt) > now);
  const oldUrgent = data.items.filter(item => Date.parse(item.reviewExpiresAt) <= start + urgentMs).length;
  const newUrgent = items.filter(item => Date.parse(item.reviewExpiresAt) <= now + urgentMs).length;
  const expired = data.items.length - items.length;
  return {
    ...counts, items, pending: counts.pending - expired,
    urgent: Math.max(0, counts.urgent - oldUrgent + newUrgent),
    expiredToday: counts.expiredToday + expired,
  };
}
