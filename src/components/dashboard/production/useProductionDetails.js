import { useEffect, useState } from "react";
import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import { ANALYTICS_MS } from "../../../hooks/refreshSchedule";
import dashboardService from "../../../services/dashboardService";
import { validProductionDetails } from "./productionTrends";

export default function useProductionDetails(areaId, range, selection, period) {
  const [category, setCategory] = useState(selection.category);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pending = search !== input.trim();
  useEffect(() => {
    const timer = setTimeout(() => setSearch(input.trim()), 300);
    return () => clearTimeout(timer);
  }, [input]);
  const filter = { range, date: selection.date, category, search, page, pageSize: 10 };
  const query = useDashboardQuery("trends", [areaId, "detail", filter, period.fromDate, period.toDate], async signal => {
    const result = await dashboardService.getProductionDetails(areaId, filter, signal);
    if (!validProductionDetails(result, areaId, filter, period)) throw new Error("Invalid production details");
    return result;
  }, { interval: ANALYTICS_MS, daily: true, enabled: !pending });
  useEffect(() => {
    if (query.data && page > 1 && !query.data.items.length) setPage(1);
  }, [query.data, page]);
  return {
    query: pending ? { loading: true, readOnly: true } : query,
    page, setPage, input, category,
    changeSearch(value) { setInput(value); setPage(1); },
    changeCategory(value) { setCategory(value); setPage(1); },
  };
}
