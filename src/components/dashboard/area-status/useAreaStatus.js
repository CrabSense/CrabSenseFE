import { useState } from "react";
import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import dashboardService from "../../../services/dashboardService";
import { responseScope } from "../../../hooks/refreshSchedule";
import { PAGE_SIZE, PREVIEW_SIZE, validAreaPage } from "./areaStatus";

export default function useAreaStatus(areaId, restore) {
  const [query, setQuery] = useState(() => restore?.size === PAGE_SIZE &&
    Number.isSafeInteger(restore.page) && restore.page > 0 && restore.page <= 100000
    ? { page: restore.page, size: PAGE_SIZE } : { page: 1, size: PREVIEW_SIZE });
  const { page, size } = query;
  const result = useDashboardQuery("areas", [areaId, page, size], async signal => {
    const data = await dashboardService.getAreaStatus(areaId, page, size, signal);
    if (!responseScope(data, areaId) || !validAreaPage(data, areaId, page, size)) {
      throw new Error("Invalid area status response");
    }
    const last = Math.max(1, Math.ceil(data.totalCount / size));
    if (!signal.aborted && page > last) setQuery({ page: last, size });
    return data;
  });
  function load(next = page, limit = size) {
    if (next === page && limit === size) return result.reload();
    setQuery({ page: next, size: limit });
  }
  return { ...result, busy: result.loading, load, page, size };
}
