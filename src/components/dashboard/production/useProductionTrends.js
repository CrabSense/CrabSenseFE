import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import dashboardService from "../../../services/dashboardService";
import { ANALYTICS_MS } from "../../../hooks/refreshSchedule";
import { validTrends } from "./productionTrends";

export default function useProductionTrends(areaId, range, refreshKey) {
  return useDashboardQuery("trends", [areaId, range, refreshKey], async signal => {
    const data = await dashboardService.getProductionTrends(areaId, range, signal);
    if (!validTrends(data, areaId, range)) throw new Error("Invalid production trends");
    return data;
  }, { interval: ANALYTICS_MS, daily: true, reuse: true });
}
