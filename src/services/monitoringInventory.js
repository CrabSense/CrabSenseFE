// Do not coerce null, strings, booleans or invalid counters into zero.
export const validCount=value=>Number.isSafeInteger(value)&&value>=0;
const invalid = { kind: "unknown", total: null, online: null, percentage: null, isOnline: null };

export function deviceInventory(devices) {
  const total = devices?.totalCount, online = devices?.onlineCount;
  if (!validCount(total) || !validCount(online) || online > total || devices.isOnline !== (online > 0))
    return invalid;
  if (!total) return { ...invalid, kind: "empty", total, online };
  const counts = [devices.offlineCount, devices.unknownCount, devices.maintenanceCount, devices.errorCount];
  // A missing breakdown from an older server cannot prove a whole-area outage.
  if (!counts.every(validCount) || counts.reduce((n, count) => n + count, online) !== total)
    return invalid;
  const [offline, unknown, maintenance, error] = counts;
  const isOnline = online > 0 ? true : offline === total ? false : null;
  const kind = online === total ? "normal" : isOnline === false ? "offline" :
    unknown === total ? "unknown" : "warning";
  return { kind, total, online, offline, unknown, maintenance, error, isOnline,
    percentage: devices.onlinePercentage ?? Math.round(online * 1000 / total) / 10 };
}

export const deviceStates = ["online", "offline", "unknown", "maintenance", "error"];

export function validDevicePage(data, areaId, page, state, size = 25) {
  const totals = data?.deviceTotals;
  if (!totals || !validCount(totals.totalDevices) || data.page !== page ||
    !Number.isFinite(Date.parse(data.asOfUtc)) || !Array.isArray(data.items) ||
    typeof data.hasMore !== "boolean") return false;
  const counts = deviceStates.map(s => totals[s + "Devices"]);
  if (!counts.every(validCount) || counts.reduce((n, value) => n + value, 0) !== totals.totalDevices)
    return false;
  const total = state ? totals[state + "Devices"] : totals.totalDevices;
  return (totals.totalDevices === 0 || (Number.isFinite(totals.iotOnlinePercentage)
      && totals.iotOnlinePercentage >= 0 && totals.iotOnlinePercentage <= 100))
    && data.items.length === Math.min(size, Math.max(0, total - (page - 1) * size))
    && data.hasMore === (total > page * size)
    && new Set(data.items.map(row => row.id)).size === data.items.length
    && data.items.every(row => row.id && row.code && row.areaId && (!areaId || row.areaId === areaId)
      && deviceStates.includes(row.state) && (!state || row.state === state));
}
