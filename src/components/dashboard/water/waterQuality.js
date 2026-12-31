import { explicitArea } from "../../../services/rasWaterModel.js";

export const ranges = { "1h": 1, "6h": 6, "24h": 24, "7d": 168 };
const units = { temperature: ["°C"], ph: ["pH"], tds: ["ppm", "mg/L"] };
const sampleUnits = { NO2: ["mg/L NO2"], NO3: ["mg/L NO3"], NH3: ["mg/L NH3", "mg/L NH4", "mg/L TAN-N"] };
const finite = Number.isFinite;
const utc = value => typeof value === "string" && /(?:Z|\+00:00)$/.test(value) ? Date.parse(value) : NaN;

export function validWater(data, areaId, range, liveOnly = false) {
  if (!explicitArea(areaId) || data?.farmingAreaId !== areaId || data.range !== range ||
      !Object.hasOwn(ranges, range) || !Array.isArray(data.metrics) || data.metrics.length !== 3 ||
      !Array.isArray(data.samples) || data.samples.length !== (liveOnly ? 0 : 3)) return false;
  const start = utc(data.fromUtc), end = utc(data.toUtc);
  if (end - start !== ranges[range] * 3600000) return false;
  if (data.stationStatus === "connected" && !(utc(data.freshUntilUtc) >= end)) return false;
  if (data.metrics.some(m => m?.source !== data.metrics[0]?.source)) return false;
  return Object.keys(units).every((key, index) => {
    const metric = data.metrics[index];
    if (metric?.kind !== key || !units[key].includes(metric.unit) ||
        !["ras", "waterbench"].includes(metric.source) ||
        !Array.isArray(metric.points) || metric.points.length > 242 ||
        ![metric.current, metric.change, metric.minimum, metric.maximum, metric.lower, metric.upper]
          .every(n => n == null || finite(n))) return false;
    if (metric.relatedAlertIds != null &&
      (!Array.isArray(metric.relatedAlertIds) || !metric.relatedAlertIds.every(explicitArea))) return false;
    if (metric.lower != null && metric.upper != null && metric.lower >= metric.upper) return false;
    if (metric.current != null && (metric.status !== "live" ||
        (metric.source === "waterbench" && data.stationStatus !== "connected") ||
        (metric.connectionStatus != null && metric.connectionStatus !== "connected") ||
        (metric.freshUntilUtc != null && !(utc(metric.freshUntilUtc) >= end)) ||
        utc(metric.measuredAt) < start || !(utc(metric.measuredAt) <= end) ||
        metric.points.at(-1)?.value !== metric.current)) return false;
    let last = start - 1;
    return metric.points.every(point => {
      const at = utc(point?.at);
      if (!(at > last && at <= end) || (point.value != null && !finite(point.value))) return false;
      last = at;
      return true;
    });
  }) && (liveOnly || Object.keys(sampleUnits).every((kind, index) => {
    const sample = data.samples[index];
    const publication = p => sampleUnits[kind].includes(p.unit) && finite(p.value) && p.value >= 0 &&
      utc(p.publishedAt) <= end;
    if (sample?.analyte !== kind || (sample.previousPublication && !publication(sample.previousPublication))) return false;
    if (sample.receivedAt != null && !(utc(sample.receivedAt) <= end)) return false;
    return sample.status === "published"
      ? publication(sample) && utc(sample.receivedAt ?? sample.sampleAt) <= utc(sample.publishedAt)
      : sample.value == null;
  }));
}

export function waterFormat(language) {
  const english = language === "en";
  const tr = (vi, en) => english ? en : vi;
  const number = new Intl.NumberFormat(english ? "en-US" : "vi-VN", { maximumFractionDigits: 3 });
  const format = options => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", ...options });
  const day = { day: "2-digit", month: "2-digit" };
  const clock = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  const seconds = format({ ...clock, second: "2-digit" });
  const date = format(day), time = format(clock), full = format({ ...day, year: "numeric" });
  return {
    tr,
    value: n => finite(n) ? number.format(n) : "—",
    tick: (at, weekly) => (weekly ? date : time).format(at),
    precise: at => finite(utc(at)) ? seconds.format(utc(at)) + " · " + full.format(utc(at)) : "—",
    stamp: at => finite(utc(at)) ? time.format(utc(at)) + " · " + full.format(utc(at)) : "—",
  };
}

export function plotData(metric, data) {
  const start = utc(data.fromUtc), end = utc(data.toUtc);
  const points = metric.points.map(p => ({ ...p, time: utc(p.at), value: p.value ?? null }));
  const bounds = [metric.minimum, metric.maximum, metric.lower, metric.upper].filter(finite);
  const min = Math.min(...bounds), max = Math.max(...bounds);
  const pad = Math.max((max - min) * 0.1, metric.kind === "tds" ? 1 : 0.05);
  const step = metric.kind === "tds" ? 1 : metric.kind === "temperature" ? .5 : .1;
  return {
    points,
    domain: [start, end],
    ticks: [0, 1, 2, 3].map(i => start + (end - start) * i / 3),
    yDomain: bounds.length ? [Math.floor((min - pad) / step) * step, Math.ceil((max + pad) / step) * step] : [0, 1],
  };
}

// Keep history visible while a stale current value is cleared, including during slow refreshes.
export function expireWater(data, elapsed) {
  const now = utc(data.toUtc) + elapsed;
  const expired = data.stationStatus === "connected" && now >= utc(data.freshUntilUtc);
  const metrics = data.metrics.map(m => {
    const stale = m.source === "waterbench" ? expired :
      m.current != null && now >= (utc(m.freshUntilUtc) || utc(m.measuredAt) + 300000);
    const current = stale ? { ...m, current: null, measuredAt: null, change: null, status: "stale",
      lastValidMeasuredAt: m.lastValidMeasuredAt ?? m.measuredAt, reasonCode: "stale",
      connectionStatus: "unverified" } : m;
    return { ...current, assessment: assessment(current) };
  });
  const evaluated = metrics.filter(m => m.assessment !== "unknown");
  const valid = metrics.filter(m => m.current != null).length;
  return {
    ...data, metrics, stationStatus: expired ? "stale" : data.stationStatus,
    validMetricCount: valid, evaluatedMetricCount: evaluated.length,
    outOfRangeCount: evaluated.length ? evaluated.filter(m => m.assessment !== "within").length : null,
    dataStatus: valid === 3 ? "ready" : valid ? "partial" : metrics.some(m => m.status === "stale") ? "stale" : "empty",
    missingFields: metrics.filter(m => m.current == null).map(m => m.kind),
  };
}

export function assessment(m) {
  if (m.isFieldEstimate || m.current == null || m.status !== "live" || (m.lower == null && m.upper == null) ||
      (m.thresholdStatus && m.thresholdStatus !== "configured")) return "unknown";
  return m.lower != null && m.current < m.lower ? "below" : m.upper != null && m.current > m.upper ? "above" : "within";
}

export function waterPath(page, areaId, range, item) {
  const params = new URLSearchParams({ farmingAreaId: areaId, from: "dashboard", waterRange: range });
  if (item?.kind) {
    params.set("waterMetric", item.kind);
    if (item.sourceId) params.set("waterSource", item.sourceId);
  }
  if (item?.batchKey) params.set("waterBatch", item.batchKey);
  if (item?.analyte) params.set("analyte", item.analyte);
  return "/" + page + "?" + params;
}

export function sampleUnit(unit) {
  return unit?.replace("NH4", "NH₄").replace("NH3", "NH₃").replace("NO2", "NO₂").replace("NO3", "NO₃");
}

export function thresholdText(m, { tr, value }) {
  if (m.isFieldEstimate) return "";
  if (m.thresholdStatus === "ambiguous") return tr("Trùng cấu hình ngưỡng", "Conflicting limits");
  if (m.thresholdStatus === "invalid") return tr("Ngưỡng không hợp lệ", "Invalid limits");
  if (m.lower == null && m.upper == null) return tr("Chưa cấu hình ngưỡng", "No limits configured");
  const label = m.lower == null ? "≤ " + value(m.upper) : m.upper == null ? "≥ " + value(m.lower) :
    value(m.lower) + " – " + value(m.upper);
  return tr("Ngưỡng ", "Limits ") + label + (m.kind === "ph" ? "" : " " + m.unit);
}
