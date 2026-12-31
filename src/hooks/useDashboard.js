import dashboardService from "../services/dashboardService";
import { useDashboardQuery } from "./useDashboardRefresh";
import { responseScope } from "./refreshSchedule";
import { normalizeOverview } from "../utils/dashboardDataState";

export default function useDashboard(areaId = null, periodRange = null, crabLotId = null) {
  const query = useDashboardQuery("overview", [areaId, periodRange, crabLotId], async signal => {
    const data = await dashboardService.getOverview(areaId, periodRange, crabLotId, signal);
    if (!responseScope(data, areaId) || !Number.isFinite(Date.parse(data.asOfUtc ?? data.lastUpdated))) {
      throw new Error("Invalid dashboard snapshot");
    }
    return normalizeOverview(data);
  }, { daily: true });
  return { ...query, overview: query.data };
}
