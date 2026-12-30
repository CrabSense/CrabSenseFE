import { useEffect, useState } from "react";
import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import dashboardService from "../../../services/dashboardService";
import { blankFilters, validToday } from "./productionToday";

export async function loadToday(areaId, areas, filter, signal) {
  const data = await dashboardService.getProductionToday(areaId, filter, signal);
  if (!validToday(data, areaId, areas, filter)) throw new Error("Invalid daily production response");
  return data;
}

export default function useProductionToday(areaId, areas, selection) {
  const [input, setInput] = useState(selection.code || "");
  const [filter, setFilter] = useState(() => ({
    ...blankFilters, category: selection.card, search: selection.code || "", pageSize: 10, page: 1,
  }));
  const pending = input.trim() !== filter.search;
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setFilter(f => ({ ...f, page: 1, search: input.trim() })), 300);
    return () => clearTimeout(timer);
  }, [input, pending]);
  const query = useDashboardQuery("card", ["today", areaId, filter],
    signal => loadToday(areaId, areas, filter, signal), { daily: true, enabled: !pending });
  const data = query.data;
  useEffect(() => {
    if (data && !data.items.length && filter.page > 1) setFilter(f => ({ ...f, page: 1 }));
  }, [data, filter.page]);
  function change(update) {
    setFilter(f => ({ ...f, page: 1, ...update }));
  }
  return { query: pending ? { loading: true, readOnly: true } : query,
    filter, input, setInput, change, clear() { setInput(""); change(blankFilters); } };
}
