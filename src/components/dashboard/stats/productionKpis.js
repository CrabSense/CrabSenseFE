import { known, farmTimeZone } from "./dashboardCards.js";
import { currentDashboardPeriodValue, getDashboardPeriodRange } from "../../../utils/dashboardPeriod.js";

export function kpiMetrics(tr) {
  return [
    { key: "survivalRate", count: "survivalCrabs", label: tr("Tỷ lệ sống", "Survival rate"),
      help: tr("Cua còn sống cuối kỳ hoặc đã thu hoạch trong kỳ chia cho số cua tính KPI.",
        "Crabs alive at the end or harvested in the period divided by eligible crabs.") },
    { key: "moltingRate", count: "moltedCrabs", label: tr("Tỷ lệ lột thành công", "Molting rate"),
      help: tr("Cua có ít nhất một lần lột thành công trong kỳ chia cho số cua tính KPI. Loại các lần đã hủy.",
        "Crabs with a successful, non-voided molt during the period divided by eligible crabs.") },
    { key: "harvestRate", count: "harvestedCrabs", label: tr("Tỷ lệ thu hoạch", "Harvest rate"),
      help: tr("Cua đã thu hoạch trong kỳ chia cho số cua tính KPI.", "Harvested crabs divided by eligible crabs.") },
    { key: "mortalityRate", count: "deadCrabs", label: tr("Tỷ lệ chết", "Mortality rate"),
      help: tr("Cua chết đã xác nhận trong kỳ chia cho số cua tính KPI. Không tính cua thất lạc hoặc chờ xác nhận.",
        "Confirmed deaths divided by eligible crabs. Missing crabs and pending confirmations are excluded.") },
    { key: "totalHarvestWeightKg", count: "harvestedCrabs", label: tr("Khối lượng thu hoạch", "Harvest weight"),
      help: tr("Tổng khối lượng cân của cua thu hoạch trong kỳ. Mỗi con tính một lần. Biến động tính theo % so với kỳ trước.",
        "Total weight of harvested crabs counted once each. Change is relative to the previous period.") },
    { key: "moltingAmongHarvestedRate", count: "moltedBeforeHarvestCount", label: tr("Lột trước thu hoạch", "Molted before harvest"),
      help: tr("Cua đã lột trước hoặc đúng lúc thu hoạch chia cho số cua thu hoạch. Nếu chỉ có ghi nhận lột muộn hơn, cần đối soát thời điểm.",
        "Harvested crabs with a molt at or before harvest divided by all harvested crabs. Later observations need review.") },
  ];
}

export function kpiChange(key, current, previous) {
  if (!known(current) || !known(previous)) return null;
  const relative = key === "totalHarvestWeightKg";
  if (relative && previous === 0 && current > 0) return null;
  const delta = relative && previous ? 100 * (current - previous) / previous : current - previous;
  const amount = Math.round((Math.abs(delta) + Number.EPSILON) * 100) / 100;
  if (!amount) return { amount: 0, direction: "same", tone: "neutral", relative };
  const up = delta > 0;
  return { amount, direction: up ? "up" : "down", relative,
    tone: up !== (key === "mortalityRate") ? "good" : "bad" };
}

export function kpiValue(format, key, value) {
  return key === "totalHarvestWeightKg" ? format.kg(value) : format.percent(value);
}

export function kpiDate(date) {
  return date.split("-").reverse().join("/");
}

export function eligibleLots(lots, areaId) {
  return lots.filter(lot => !areaId || lot.farmingAreaIds?.includes(areaId));
}

function validPeriod(p) {
  if (!p || !Number.isSafeInteger(p.totalCrabs) || p.totalCrabs < 0 || !p.toDate
    || !Number.isFinite(Date.parse(p.endUtcExclusive))) return false;
  for (const key of ["survivalCrabs", "moltedCrabs", "harvestedCrabs", "deadCrabs", "missingCrabs",
    "missingWeightCount", "pendingReconciliationCount", "moltedBeforeHarvestCount"]) {
    if (!Number.isSafeInteger(p[key]) || p[key] < 0 || p[key] > p.totalCrabs) return false;
  }
  if (p.pendingReconciliationCount + p.moltedBeforeHarvestCount > p.harvestedCrabs
    || p.missingWeightCount > p.harvestedCrabs) return false;
  const rate = (n, num, den) => den ? known(n) && n <= 100 && Math.abs(n - 100 * num / den) <= .005001 : n == null;
  return rate(p.survivalRate, p.survivalCrabs, p.totalCrabs) &&
    rate(p.moltingRate, p.moltedCrabs, p.totalCrabs) &&
    rate(p.harvestRate, p.harvestedCrabs, p.totalCrabs) &&
    rate(p.mortalityRate, p.deadCrabs, p.totalCrabs)
    && (p.totalCrabs && !p.missingWeightCount ? known(p.totalHarvestWeightKg) : p.totalHarvestWeightKg == null)
    && rate(p.moltingAmongHarvestedRate, p.moltedBeforeHarvestCount, p.pendingReconciliationCount ? 0 : p.harvestedCrabs);
}

export function validKpis(data, areaId, lotId, type, range) {
  if (!data || (data.farmingAreaId || null) !== (areaId || null) || (data.crabLotId || null) !== (lotId || null)
    || data.periodType !== type || data.timeZone !== farmTimeZone || !validPeriod(data.current)) return false;
  if (type === "all") return !data.previous && !data.current.startUtc;
  return validPeriod(data.previous) && data.current.fromDate && data.previous.fromDate
    && Date.parse(data.current.startUtc) === Date.parse(range?.periodStartUtc)
    && Date.parse(data.current.endUtcExclusive) <= Date.parse(range?.periodEndUtc)
    && Date.parse(data.previous.endUtcExclusive) <= Date.parse(data.current.startUtc);
}

export const beforeMetric = "moltingAmongHarvestedRate";
export const weightMetric = "totalHarvestWeightKg";

export function kpiPath(area, lot, type, period, snapshot, compare = false) {
  const params = new URLSearchParams({ farmingAreaId: area || "all", periodType: type });
  if (lot) params.set("lot", lot);
  if (type !== "all") {
    if (period) params.set("period", period);
    else if (snapshot?.fromDate) params.set("period", currentDashboardPeriodValue(type, new Date(snapshot.fromDate)));
  }
  if (compare) params.set("view", "compare-lots");
  else if (snapshot?.fromDate) {
    params.set("fromDate", snapshot.fromDate);
    params.set("toDate", snapshot.toDate);
  } else {
    // The comparison page has no snapshot until at least two lots are selected.
    const bounds = getDashboardPeriodRange(type, period);
    if (bounds) {
      const farmDate = new Intl.DateTimeFormat("sv-SE", { timeZone: farmTimeZone });
      params.set("fromDate", farmDate.format(Date.parse(bounds.periodStartUtc)));
      params.set("toDate", farmDate.format(Math.min(Date.now(), Date.parse(bounds.periodEndUtc) - 1)));
    }
  }
  return "/analytics?" + params;
}

export function kpiMatches(a, b) {
  return ["totalCrabs", "survivalCrabs", "moltedCrabs", "harvestedCrabs", "deadCrabs", "missingCrabs",
    "moltedBeforeHarvestCount", "pendingReconciliationCount", "missingWeightCount", "totalHarvestWeightKg",
    "averageHarvestWeightGram"].every(key => (a[key] ?? null) === (b[key] ?? null));
}

export function validKpiPage(data, base, filter, item) {
  const f = data?.filter;
  const period = base[filter.period];
  const s = data?.summary;
  if (!period || !f || !validPeriod(s) || !data.scopeVersion || data.scopeVersion !== base.scopeVersion ||
      data.periodType !== base.periodType || data.timeZone !== farmTimeZone ||
      (data.farmingAreaId || null) !== (base.farmingAreaId || null) ||
      (data.crabLotId || null) !== (base.crabLotId || null) ||
      !Number.isFinite(Date.parse(data.asOfUtc)) || (s.startUtc ?? null) !== (period.startUtc ?? null) ||
      s.toDate !== period.toDate || Object.keys(filter).some(k => (f[k] ?? "") !== filter[k]) ||
      !Array.isArray(data.items) || !Number.isSafeInteger(data.totalCount) || data.totalCount < 0 ||
      !Number.isSafeInteger(data.voucherCount) || data.voucherCount < 0 || data.voucherCount > s.harvestedCrabs ||
      data.items.length !== Math.max(0, Math.min(f.pageSize, data.totalCount - (f.page - 1) * f.pageSize)) ||
      data.hasMore !== (f.page * f.pageSize < data.totalCount)) return false;
  const before = f.metric === beforeMetric;
  const weight = f.metric === weightMetric;
  const total = before || weight ? s.harvestedCrabs : s.totalCrabs;
  const included = weight ? total - s.missingWeightCount : s[item.count];
  const expected = { all: total, included, excluded: total - included, review: s.pendingReconciliationCount,
    unweighed: s.missingWeightCount, unrecorded: total - included - s.pendingReconciliationCount }[f.status];
  if (f.search ? data.totalCount > expected : data.totalCount !== expected) return false;
  const ids = new Set();
  return data.items.every(row => {
    if (!row?.crabId || ids.has(row.crabId) || !row.areaId || !row.boxId || !row.boxCode ||
        (data.farmingAreaId && row.areaId !== data.farmingAreaId) || typeof row.included !== "boolean" ||
        (f.status === "included" && !row.included) || (f.status === "excluded" && row.included) ||
        (!["all", "included", "excluded"].includes(f.status) && row.status !== f.status) ||
        ((before || weight) && !row.harvestedAt) ||
        (row.status === "review" && !(Date.parse(row.moltedAt) > Date.parse(row.harvestedAt))) ||
        (row.weightGram != null && !known(row.weightGram)) ||
        (row.voucher && (!row.voucher.id || !row.voucher.code || !row.harvestedAt))) return false;
    ids.add(row.crabId);
    return true;
  });
}
