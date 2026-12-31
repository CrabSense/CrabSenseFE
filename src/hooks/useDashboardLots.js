import { useDashboardQuery } from "./useDashboardRefresh";
import { ANALYTICS_MS } from "./refreshSchedule";
import dashboardService from "../services/dashboardService";

export default function useDashboardLots(areaId) {
  const query = useDashboardQuery("lots", [areaId], signal =>
    dashboardService.getCrabLots(areaId, signal), { interval: ANALYTICS_MS, reuse: true });
  return { ...query, data: query.data?.items };
}
