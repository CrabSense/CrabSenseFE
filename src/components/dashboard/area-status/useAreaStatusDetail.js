import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import useSelectedArea from "../../../hooks/useSelectedArea";
import dashboardService from "../../../services/dashboardService";
import { validAreaDetail } from "./areaStatus";

export default function useAreaStatusDetail(areaId, rowId) {
  const { selectedAreaId, areas, scopeVersion } = useSelectedArea();
  const allowed = areas.some(a => a.id === areaId) && (!selectedAreaId || areaId === selectedAreaId);
  const query = useDashboardQuery("areaDetail", [selectedAreaId, areaId, rowId], async signal => {
    try {
      const result = await dashboardService.getAreaStatusDetail(areaId, rowId, signal);
      if (!validAreaDetail(result, areaId, rowId) || result.scopeVersion !== "area:" + areaId) {
        throw new Error("Invalid area detail");
      }
      // All-areas dashboards also revalidate changes to their complete assignment set.
      return selectedAreaId ? result : { ...result, scopeVersion: result.allAreasScopeVersion };
    } catch (error) {
      if (error.status !== 404) throw error;
      return { missing: true, scopeVersion: selectedAreaId ? "area:" + areaId : scopeVersion };
    }
  }, { enabled: allowed });
  return allowed ? query : { denied: true, readOnly: true };
}
