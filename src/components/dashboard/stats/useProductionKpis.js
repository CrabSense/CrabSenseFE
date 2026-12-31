import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import dashboardService from "../../../services/dashboardService";
import { ANALYTICS_MS } from "../../../hooks/refreshSchedule";
import { currentDashboardPeriodValue, getDashboardPeriodRange } from "../../../utils/dashboardPeriod";
import { validKpis } from "./productionKpis";

export default function useProductionKpis(areaId, type, value, lotIds, refreshKey) {
  const range = type === "all" ? null : getDashboardPeriodRange(type, value);
  const valid = type === "all" || (Boolean(range) && value <= currentDashboardPeriodValue(type));
  const result = useDashboardQuery("kpis", [areaId, type, value, lotIds, refreshKey], signal =>
    Promise.all(lotIds.map(async id => {
      const data = await dashboardService.getProductionKpis(areaId, range, id, signal);
      if (!validKpis(data, areaId, id, type, range)) throw new Error("Invalid KPI response");
      return data;
    })), { enabled: valid && lotIds.length > 0, interval: ANALYTICS_MS, daily: true, reuse: true });
  return valid ? { ...result, range, pages: result.data } : { invalid: true, readOnly: true };
}
