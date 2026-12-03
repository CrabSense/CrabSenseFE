
import { useCallback, useEffect, useRef, useState } from "react";
import dashboardService from "../services/dashboardService";

export default function useDashboard(
  farmingAreaId = null,
  periodRange = null,
  crabLotId = null
) {
  const [overview, setOverview] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const requestIdRef = useRef(0);
  const loadedScopeRef = useRef(undefined);

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      const requestId = ++requestIdRef.current;
      const areaId = farmingAreaId || null;
      const scopeKey = JSON.stringify([
        areaId,
        crabLotId || null,
        periodRange?.periodStartUtc || null,
        periodRange?.periodEndUtc || null,
      ]);

      const canRefresh =
        isRefresh &&
        loadedScopeRef.current === scopeKey;

      if (canRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setRefreshing(false);
        setOverview(null);
      }

      setError(null);

      try {
        const overviewData = await dashboardService.getOverview(
          areaId,
          periodRange,
          crabLotId
        );

        if (requestId !== requestIdRef.current) return;

        setOverview(overviewData);
        loadedScopeRef.current = scopeKey;
      } catch (err) {
        if (requestId !== requestIdRef.current) return;

        console.error("Dashboard loading failed:", err);
        setError(err?.message || "Unable to load dashboard.");

        setOverview(null);
        loadedScopeRef.current = undefined;
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [farmingAreaId, periodRange, crabLotId]
  );

  useEffect(() => {
    loadDashboard(false);

    return () => {
      requestIdRef.current += 1;
    };
  }, [loadDashboard]);

  const reload = useCallback(
    () => loadDashboard(true),
    [loadDashboard]
  );

  return {
    overview,
    loading,
    refreshing,
    error,
    reload,
  };
}
