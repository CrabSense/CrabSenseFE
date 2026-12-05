// Verify the Dashboard KPI event-cohort contract before rendering the report.
export function efficiencyRate(value) {
  return typeof value === "number" && Number.isFinite(value) &&
    value >= 0 && value <= 100 ? value : null;
}

const cohortBasis = "dashboard-kpi-event-cohort-v1";
const counts = ["totalCrabs", "aliveCrabs", "moltingCrabs", "moltedCrabs",
  "harvestedCrabs", "deadCrabs", "unclassifiedCrabs"];
const rates = ["survivalRate", "moltingRate", "harvestRate", "mortalityRate", "aliveRate"];

export function verifyEfficiency(data, areaId = null) {
  if (!data || data.cohortBasis !== cohortBasis ||
      (data.farmingAreaId ?? null) !== (areaId || null) ||
      counts.some(key => !Number.isSafeInteger(data[key]) || data[key] < 0)) {
    throw new Error("Unverified operational efficiency report.");
  }
  if (data.aliveCrabs > data.totalCrabs || data.harvestedCrabs > data.totalCrabs || data.deadCrabs > data.totalCrabs || data.unclassifiedCrabs !== Math.max(0, data.totalCrabs - data.aliveCrabs - data.harvestedCrabs - data.deadCrabs)) {
    throw new Error("Invalid operational efficiency counts.");
  }
  const result = Object.fromEntries(counts.map(key => [key, data[key]]));
  for (const key of rates) {
    const raw = data[key];
    if (data.totalCrabs === 0 ? raw != null : efficiencyRate(raw) === null) {
      throw new Error("Invalid operational efficiency rate.");
    }
    result[key] = data.totalCrabs === 0 ? null : raw;
  }
  return { ...result, farmingAreaId: areaId || null,
    cohortBasis: data.cohortBasis, healthScore: null,
    survivalCrabs: data.survivalCrabs,
    totalHarvestWeightKg: data.totalHarvestWeightKg,
    moltingAmongHarvestedRate: data.moltingAmongHarvestedRate };
}
