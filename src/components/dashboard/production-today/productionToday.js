import { farmTimeZone, known } from "../stats/dashboardCards.js";

const count = n => Number.isSafeInteger(n) && n >= 0;
const validTime = value => Number.isFinite(Date.parse(value));
const farmDate = new Intl.DateTimeFormat("sv-SE", { timeZone: farmTimeZone });
const day = value => farmDate.format(Date.parse(value));

export const blankFilters = { search: "", status: "all", crabLotId: "", voucherId: "", source: "", cause: "" };

export const causes = {
  Unknown: ["Chưa xác định", "Unknown"], Disease: ["Bệnh", "Disease"], WaterQuality: ["Chất lượng nước", "Water quality"],
  Cannibalism: ["Ăn thịt lẫn nhau", "Cannibalism"], Temperature: ["Nhiệt độ", "Temperature"],
  Feeding: ["Cho ăn", "Feeding"], Handling: ["Vận chuyển hoặc xử lý", "Handling"], Other: ["Khác", "Other"],
};
export const sources = {
  manual: ["Nhân viên ghi nhận", "Manual observation"],
  "harvest-direct": ["Quan sát khi thu hoạch trực tiếp", "Observed at direct harvest"],
  "harvest-assignment": ["Quan sát khi thu hoạch", "Observed at harvest"],
  harvest: ["Thu hoạch", "Harvest"], "mortality-observation": ["Quan sát khi ghi nhận cua chết", "Observed at death"],
  ai: ["AI", "AI"],
};

export const categoryTitles = {
  stocking: ["Chi tiết thả mới", "Stocking details"], molting: ["Chi tiết lột thành công", "Successful molts"],
  harvest: ["Chi tiết thu hoạch", "Harvest details"], mortality: ["Chi tiết cua chết", "Mortality details"],
};

export function matchesCard(data, overview) {
  if (!overview) return true;
  const s = data.summary;
  const stamp = overview.asOfUtc ?? overview.lastUpdated;
  if (!validTime(stamp) || day(stamp) !== data.date || data.scopeVersion !== overview.scopeVersion) return false;
  switch (data.filter.category) {
    case "stocking": return s.totalCrabs === overview.stockedToday && s.lotCount === overview.stockedLotsToday &&
      s.boxCount === overview.stockedBoxesToday;
    case "molting": return s.totalCrabs === overview.moltedToday && s.harvestObservationCount === overview.moltedAtHarvestToday &&
      s.pendingReconciliationCount === overview.moltsToReviewToday;
    case "harvest": return s.totalCrabs === overview.harvestedToday && s.voucherCount === overview.harvestVouchersToday &&
      (s.totalWeightKg ?? null) === (overview.harvestWeightTodayKg ?? null) && s.missingWeightCount === overview.missingWeightCount;
    case "mortality": return s.totalCrabs === overview.deathsToday && s.unknownCauseCount === overview.unknownCauseDeathsToday;
    default: return false;
  }
}

export function validToday(data, areaId, areas, filter) {
  const s = data?.summary, f = data?.filter;
  if (!s || !f || !data.scopeVersion || data.timeZone !== farmTimeZone || (data.farmingAreaId ?? null) !== (areaId || null)
      || !validTime(data.asOfUtc) || day(data.asOfUtc) !== data.date || !Object.hasOwn(categoryTitles, f.category)
      || Object.keys(filter).some(key => (f[key] ?? "") !== filter[key])
      || !count(s.totalCrabs) || !count(data.totalCount) || data.totalCount > s.totalCrabs
      || !["boxCount", "lotCount", "voucherCount", "harvestObservationCount", "pendingReconciliationCount", "unknownCauseCount",
        "missingWeightCount"].every(key => count(s[key]) && s[key] <= s.totalCrabs)
      || ![data.items, data.lots, data.vouchers, data.sources, data.causes].every(Array.isArray)
      || data.vouchers.length !== s.voucherCount || data.lots.length > s.lotCount
      || ![...data.vouchers, ...data.lots].every(opt => opt?.id && opt.code)
      || !count(f.page) || !f.page || !count(f.pageSize) || !f.pageSize || f.pageSize > 50
      || data.items.length !== Math.max(0, Math.min(f.pageSize, data.totalCount - (f.page - 1) * f.pageSize))
      || data.hasMore !== (f.page * f.pageSize < data.totalCount)) return false;
  if (Object.entries(blankFilters).every(([k, v]) => (f[k] ?? "") === v) && data.totalCount !== s.totalCrabs) return false;
  if (f.category !== "molting" && (s.missingWeightCount > 0 ? s.totalWeightKg != null : !known(s.totalWeightKg))) return false;
  const ids = new Set();
  return data.items.every(r => {
    if (!r?.crabId || ids.has(r.crabId) || !r.crabCode || !r.eventId || !r.boxId || !r.boxCode ||
        r.category !== f.category || !areas.some(a => a.id === r.areaId) || (areaId && r.areaId !== areaId) ||
        !validTime(r.occurredAt) || day(r.occurredAt) !== data.date || Date.parse(r.occurredAt) > Date.parse(data.asOfUtc)
        || (r.weightGram != null && !known(r.weightGram)) || (f.crabLotId && r.lotId !== f.crabLotId)
        || (f.source && r.source !== f.source) || (f.cause && r.cause !== f.cause)
        || (f.voucherId && r.voucher?.id !== f.voucherId)
        || (r.voucher && (!r.harvestedAt || !data.vouchers.some(v => v.id === r.voucher.id && v.code === r.voucher.code)))
        || (r.category === "harvest" && r.harvestedAt !== r.occurredAt)
        || (r.category === "molting" && r.moltedAt !== r.occurredAt)
        || (r.requiresReview && !(Date.parse(r.moltedAt) > Date.parse(r.harvestedAt)))
        || (f.status === "review" && !r.requiresReview) || (f.status === "valid" && (!r.moltedAt || !r.harvestedAt || r.requiresReview))
        || (f.status === "unharvested" && r.harvestedAt) || (f.status === "unrecorded" && r.moltedAt)
        || (f.status === "unweighed" && r.weightGram != null) || (f.status === "unknown" && r.cause !== "Unknown")) return false;
    ids.add(r.crabId);
    return true;
  });
}

export function analysisPath(areaId, date, lotId) {
  const params = new URLSearchParams({ farmingAreaId: areaId || "all", fromDate: date, toDate: date });
  if (lotId) params.set("lot", lotId);
  return "/analytics?" + params;
}
