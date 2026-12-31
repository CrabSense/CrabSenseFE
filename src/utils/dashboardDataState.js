// Each group is read atomically by the overview endpoint. Don't mix counts
// from different snapshots or interpret a missing number as a real zero.
const groups = {
  boxes: ["totalBoxes", "occupiedBoxes", "availableBoxes"],
  crabs: ["livingCrabs", "moltedCrabs", "unmoltedCrabs"],
  devices: ["totalDevices", "onlineDevices", "offlineDevices", "maintenanceDevices", "errorDevices", "unknownDevices"],
  alerts: ["openAlerts", "criticalAlerts", "acknowledgeableAlerts"],
  stocking: ["stockedToday", "stockedLotsToday"],
  molting: ["moltedToday"],
  harvest: ["harvestedToday"],
  mortality: ["deathsToday"],
};
const count = n => Number.isSafeInteger(n) && n >= 0;

export function normalizeOverview(data) {
  const missing = new Set(data.unavailableSections ?? []);
  const result = { ...data };
  const invalid = {
    boxes: data.occupiedBoxes + data.availableBoxes > data.totalBoxes ||
      (data.unavailableBoxes != null && (!count(data.unavailableBoxes) ||
        data.occupiedBoxes + data.availableBoxes + data.unavailableBoxes !== data.totalBoxes)),
    crabs: data.moltedCrabs + data.unmoltedCrabs !== data.livingCrabs,
    devices: groups.devices.slice(1).reduce((sum, key) => sum + data[key], 0) !== data.totalDevices,
    alerts: data.criticalAlerts > data.openAlerts || data.acknowledgeableAlerts > data.openAlerts ||
      (data.operationalCriticalAlerts != null && (!count(data.operationalCriticalAlerts) || !count(data.operationalOpenAlerts)
        || data.operationalCriticalAlerts > data.operationalOpenAlerts || data.operationalOpenAlerts > data.openAlerts)) ||
      !Array.isArray(data.alertGroups) || data.alertGroups.some(group => !count(group?.count) ||
        !Array.isArray(group.items) || group.items.some(item => !item?.id)),
  };
  for (const [name, fields] of Object.entries(groups)) {
    if (missing.has(name) || invalid[name] || fields.some(key => !count(data[key]))) {
      missing.add(name);
      for (const key of fields) result[key] = null;
    }
  }
  if (Object.keys(groups).every(name => missing.has(name)) && !data.moltingReview) {
    throw new Error("No valid dashboard groups");
  }
  if (missing.has("alerts")) {
    result.alertGroups = null;
    result.operationalOpenAlerts = result.operationalCriticalAlerts = null;
  }
  if (missing.has("moltingReview")) result.moltingReview = null;
  result.unavailableBoxes = missing.has("boxes") ? null : result.totalBoxes - result.availableBoxes - result.occupiedBoxes;
  if (!result.totalBoxes) result.occupancyRate = null;
  if (!result.totalDevices) result.iotOnlinePercentage = null;
  if (missing.has("harvest") || data.missingWeightCount > 0 || !Number.isFinite(data.harvestWeightTodayKg) ||
      data.harvestWeightTodayKg < 0) result.harvestWeightTodayKg = null;
  return { ...result, unavailableSections: [...missing] };
}

// Only age the fetched snapshot here. Device and sensor samples have separate
// validity windows. Never infer freshness from the date of a historical event.
export function displayState(snapshot, { enabled, online, denied }, now) {
  const expired = now >= snapshot?.dayEnd;
  const data = !enabled || denied || expired ? undefined : snapshot?.data;
  const offline = enabled && !online;
  const failed = enabled && Boolean(snapshot?.failed);
  const stale = data != null && now >= snapshot.staleAt;
  const loading = enabled && data == null && !denied && !offline && !failed;
  const refreshing = enabled && Boolean(snapshot?.pending);
  const status = !enabled ? "idle" : denied ? "forbidden" : offline ? "offline" :
    stale ? "stale" : failed ? "error" : loading ? "loading" :
    data?.unavailableSections?.length ? "partial" : refreshing ? "refreshing" : "ready";
  const first = Array.isArray(data) ? data[0] : data;
  return {
    status, data, failed, denied, offline, stale, loading, refreshing,
    asOfUtc: first?.asOfUtc ?? first?.lastUpdated ?? first?.toUtc ?? snapshot?.fetchedAt,
    readOnly: denied || offline || stale || failed || data == null,
  };
}
