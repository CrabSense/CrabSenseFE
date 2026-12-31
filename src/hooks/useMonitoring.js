import { useDashboardQuery, useExpiringSnapshot } from "./useDashboardRefresh";
import { getDevices, getOverview, getWater } from "../services/monitoringService";
import { evaluateWater } from "../components/dashboard/water/useWaterQuality";
import useRasEquipmentOverview from "../components/dashboard/ras-equipment/useRasEquipmentOverview";

export default function useMonitoring(scope, page) {
  const key = [scope.areaId, scope.modern];
  const overview = useDashboardQuery("monitorOverview", key, signal => getOverview(scope, signal),
    { interval: 10000 });
  const devices = useDashboardQuery("devices", [...key, page], signal => getDevices(scope, page, signal),
    { interval: 10000 });
  const water = useDashboardQuery("water", key, signal => getWater(scope, signal),
    { enabled: !!scope.areaId, interval: 5000, timeout: 10000 });
  const data = useExpiringSnapshot(water.data, water.started, evaluateWater);
  const ras = useRasEquipmentOverview(scope.areaId, null, 10000);
  return { overview, devices, water: { ...water, data }, ras };
}
