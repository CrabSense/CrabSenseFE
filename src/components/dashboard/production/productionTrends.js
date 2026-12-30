import { farmTimeZone, known } from "../stats/dashboardCards.js";

export const ranges = { "7d": 7, "30d": 30, "12m": 12 };
export const timeOf = (date, value) =>
  date(value, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

const count = value => Number.isInteger(value) && value >= 0;
function validCounts(row) {
  return row && count(row.moltedCount) && count(row.harvestedCount) && count(row.deathCount)
    && count(row.missingWeightCount) && row.missingWeightCount <= row.harvestedCount
    && (row.missingWeightCount ? row.harvestWeightKg == null : known(row.harvestWeightKg));
}

// Calendar dates are already in farm time. Avoid reinterpreting them in the browser's time zone.
export function validTrends(data, areaId, range) {
  const monthly = range === "12m";
  if (data?.range !== range || (data.farmingAreaId || null) !== (areaId || null)
    || data.timeZone !== farmTimeZone || data.groupBy !== (monthly ? "month" : "day")
    || !validCounts(data.summary) || !Array.isArray(data.points) || data.points.length !== ranges[range]
    || (data.summary.harvestedCount > data.summary.missingWeightCount && !known(data.summary.averageWeightGram))) return false;

  const date = new Date(data.fromDate);
  if (!Number.isFinite(date.getTime()) || (monthly && date.getUTCDate() !== 1)) return false;
  const valid = data.points.every(point => {
    if (!validCounts(point) || point.date !== date.toISOString().slice(0, 10)) return false;
    if (monthly) date.setUTCMonth(date.getUTCMonth() + 1);
    else date.setUTCDate(date.getUTCDate() + 1);
    return true;
  });
  for (const field of ["moltedCount", "harvestedCount", "deathCount", "missingWeightCount"]) {
    if (data.summary[field] !== data.points.reduce((total, p) => total + p[field], 0)) return false;
  }
  if (!data.summary.missingWeightCount && Math.abs(data.points.reduce((n, p) => n + p.harvestWeightKg, 0)
      - data.summary.harvestWeightKg) > 1e-6) return false;
  const last = data.points.at(-1)?.date;
  return valid && data.fromDate === data.points[0].date && /^\d{4}-\d{2}-\d{2}$/.test(data.toDate)
    && (monthly ? last.slice(0, 7) === data.toDate.slice(0, 7) : last === data.toDate);
}

export function dateLabel(date, monthly = false, short = false) {
  const [year, month, day] = date.split("-");
  if (monthly) return month + "/" + (short ? year.slice(2) : year);
  return day + "/" + month + (short ? "" : "/" + year);
}

export function dateTicks(points, narrow) {
  const last = points.length - 1;
  const step = narrow ? Math.ceil(last / 3) : last === 6 ? 1 : Math.ceil(points.length / 5);
  return points.filter((_, i) => i === last || (i % step === 0 && last - i >= step / 2)).map(p => p.date);
}

// Leave space above the largest point for its marker or weight label.
export function valueTicks(max, isWeight) {
  const target = Math.max(max * 1.12, isWeight ? 0.005 : 1);
  const unit = 10 ** Math.floor(Math.log10(target / 5));
  const step = [1, 2, 2.5, 5, 10].map(f => f * unit)
    .find(n => n >= target / 5 && (isWeight || Number.isInteger(n))) ?? 1;
  return Array.from({ length: Math.ceil(target / step) + 1 }, (_, i) => Number((i * step).toPrecision(10)));
}

export function analysisPath(areaId, { fromDate, toDate }) {
  return "/analytics?" + new URLSearchParams({ farmingAreaId: areaId || "all", fromDate, toDate });
}

export function selectedPeriod(data, date) {
  if (!date) return { fromDate: data.fromDate, toDate: data.toDate, summary: data.summary };
  const index = data.points.findIndex(p => p.date === date);
  if (index < 0) return null;
  const next = data.points[index + 1]?.date;
  const toDate = next ? new Date(Date.parse(next) - 86400000).toISOString().slice(0, 10) : data.toDate;
  return { fromDate: date, toDate, summary: data.points[index] };
}

// Keep the active day on the axis even for an isolated harvest in a 30-day series.
export function chartDates(points, narrow, selected) {
  const labels = dateTicks(points, narrow);
  const index = points.findIndex(p => p.date === selected);
  if (index < 0 || labels.includes(selected)) return labels;
  const gap = points.length / (narrow ? 4 : 7);
  return points.filter((p, i) => i === index || (labels.includes(p.date) && Math.abs(i - index) >= gap))
    .map(p => p.date);
}

const categories = { molting: "moltedCount", harvest: "harvestedCount", mortality: "deathCount" };

export function validProductionDetails(data, areaId, filter, period) {
  const f = data?.filter;
  if (!f || (areaId || null) !== (data.farmingAreaId || null) || data.timeZone !== farmTimeZone ||
      !data.scopeVersion || !Number.isFinite(Date.parse(data.asOfUtc)) ||
      f.range !== filter.range || f.category !== filter.category || (f.search ?? "") !== filter.search ||
      (f.date || null) !== filter.date || data.fromDate !== period.fromDate || data.toDate !== period.toDate ||
      f.page !== filter.page || f.pageSize !== filter.pageSize || !count(data.totalCount) ||
      !validCounts(data.summary) || !count(data.voucherCount) || data.voucherCount > data.summary.harvestedCount ||
      !Array.isArray(data.items) || data.items.length !== Math.max(0, Math.min(f.pageSize, data.totalCount - (f.page - 1) * f.pageSize))
      || data.hasMore !== (f.page * f.pageSize < data.totalCount)) return false;
  const total = f.category === "all" ? Object.values(categories).reduce((n, k) => n + data.summary[k], 0)
    : data.summary[categories[f.category]];
  if (data.totalCount > total || (!f.search && data.totalCount !== total)) return false;
  const start = Date.parse(data.fromDate + "T00:00:00+07:00");
  const end = Date.parse(data.toDate + "T00:00:00+07:00") + 86400000;
  const ids = new Set();
  return data.items.every(row => {
    const time = Date.parse(row?.occurredAt);
    if (!row?.eventId || !row.areaId || !row.areaCode || !row.boxId || !row.boxCode || !row.crabId ||
        (areaId && row.areaId !== areaId) || !Object.hasOwn(categories, row.category) ||
        (f.category !== "all" && row.category !== f.category) || !Number.isFinite(time) ||
        time < start || time >= end || time > Date.parse(data.asOfUtc) ||
        (row.weightGram != null && !known(row.weightGram)) ||
        (row.voucher && (row.category !== "harvest" || !row.voucher.id || !row.voucher.code ||
          !Number.isFinite(Date.parse(row.voucher.completedAt))))) return false;
    const key = row.category + "/" + row.eventId;
    if (ids.has(key)) return false;
    ids.add(key);
    return true;
  });
}

export function matchesPoint(summary, point) {
  return ["moltedCount", "harvestedCount", "deathCount", "missingWeightCount", "harvestWeightKg"]
    .every(key => (summary[key] ?? null) === (point[key] ?? null));
}
