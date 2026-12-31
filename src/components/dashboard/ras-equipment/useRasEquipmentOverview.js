import { useDashboardQuery, useExpiringSnapshot } from "../../../hooks/useDashboardRefresh";
import dashboardService from "../../../services/dashboardService";
import { explicitArea } from "../../../services/rasWaterModel";
import { useRevealActive } from "../../ui/PageReveal";
import { equipmentSnapshot } from "./rasEquipment";

function evaluateEquipment(data, elapsed) {
  const snapshot = equipmentSnapshot(data, data.farmingAreaId, elapsed);
  return { data: snapshot, next: snapshot.nextExpiry };
}

export default function useRasEquipmentOverview(areaId, refreshKey, interval = 15000) {
  const visible = useRevealActive();
  const result = useDashboardQuery("ras", [areaId, refreshKey], async signal => {
    const data = await dashboardService.getRasEquipment(areaId, signal);
    return equipmentSnapshot(data, areaId, 0);
  }, { enabled: visible && explicitArea(areaId), interval, timeout: 12000 });
  const data = useExpiringSnapshot(result.data, result.started, evaluateEquipment);
  // Keep the same panel mounted when a refresh replaces the snapshot. The layout
  // effect applies elapsed time to the new response before the browser paints.
  return { ...result, data: data ?? result.data };
}
