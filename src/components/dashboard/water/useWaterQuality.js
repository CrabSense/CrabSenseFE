import { useDashboardQuery, useExpiringSnapshot } from "../../../hooks/useDashboardRefresh";
import dashboardService from "../../../services/dashboardService";
import { explicitArea } from "../../../services/rasWaterModel";
import { useRevealActive } from "../../ui/PageReveal";
import { expireWater, validWater } from "./waterQuality";

export function evaluateWater(data, elapsed) {
  const fresh = expireWater(data, elapsed);
  const deadlines = fresh.metrics.filter(m => m.source === "ras" && m.current != null)
    .map(m => Date.parse(m.freshUntilUtc) || Date.parse(m.measuredAt) + 300000);
  if (fresh.stationStatus === "connected") deadlines.push(Date.parse(data.freshUntilUtc));
  return { data: fresh, next: Math.min(...deadlines) - Date.parse(data.toUtc) - elapsed };
}

export default function useWaterQuality(areaId, range, refreshKey) {
  const visible = useRevealActive();
  const result = useDashboardQuery("water", [areaId, range, refreshKey], async signal => {
    const data = await dashboardService.getWaterQuality(areaId, range, signal);
    if (!validWater(data, areaId, range)) throw new Error("Invalid water overview");
    return data;
  }, {
    enabled: visible && explicitArea(areaId), timeout: 15000,
    interval: data => data?.metrics?.[0]?.isFieldEstimate ? 5000 : data?.stationStatus === "connected" ? 10000 : 30000,
  });
  const data = useExpiringSnapshot(result.data, result.started, evaluateWater);
  return { ...result, data };
}
