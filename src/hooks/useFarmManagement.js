import { useCallback, useEffect, useRef, useState } from "react";

import farmManagementService from "../services/farmManagementService";

export default function useFarmManagement(farmingAreaId = null) {
  const [areas, setAreas] = useState([]);

  const [rows, setRows] = useState([]);



  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState(null);

  const generation = useRef(0);
  const [loadedArea, setLoadedArea] = useState(undefined);
  const [failed, setFailed] = useState([]);

  const load = useCallback(async (manualRefresh = false) => {
    const request = ++generation.current;
    if (manualRefresh) setRefreshing(true);
    else setLoading(true);
    const results = await Promise.allSettled([
      farmManagementService.getAreas(),
      farmManagementService.getRows(farmingAreaId),
    ]);
    if (request !== generation.current) return;
    const failures = [];
    [setAreas, setRows].forEach((set, i) => {
      const result = results[i];
      if (result.status === "rejected") failures.push(["areas", "rows"][i]);
      set(result.status === "fulfilled" ? result.value : []);
    });
    setFailed(failures);
    setError(results.find(r => r.status === "rejected")?.reason?.message || null);
    setLoadedArea(farmingAreaId);
    setLoading(false);
    setRefreshing(false);
  }, [farmingAreaId]);

  const upsertRow = useCallback((savedRow) => {
    if (!savedRow?.id) {
      return;
    }

    setRows((currentRows) => {
      const exists = currentRows.some((row) => row.id === savedRow.id);

      if (exists) {
        return currentRows.map((row) =>
          row.id === savedRow.id ? savedRow : row,
        );
      }

      return [...currentRows, savedRow];
    });
  }, []);

  const removeRow = useCallback((rowId) => {
    setRows((currentRows) => currentRows.filter((row) => row.id !== rowId));
  }, []);

  const removeArea = useCallback((areaId) => {
    setAreas((currentAreas) =>
      currentAreas.filter((area) => area.id !== areaId),
    );
  }, []);

  useEffect(() => {
    load(false);
    const invalidate = () => { generation.current++; };
    return invalidate;
  }, [load]);

  return {
    areas,
    rows,

    failed,
    loading: loading || loadedArea !== farmingAreaId,
    refreshing,
    error,

    reload: () => load(true),

    upsertRow,
    removeRow,
    removeArea,
  };
}
