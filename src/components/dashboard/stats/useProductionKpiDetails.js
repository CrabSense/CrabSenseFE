import { useEffect, useState } from "react";
import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import { ANALYTICS_MS } from "../../../hooks/refreshSchedule";
import dashboardService from "../../../services/dashboardService";
import { beforeMetric, validKpiPage } from "./productionKpis";

export default function useProductionKpiDetails(base, range, item) {
  const [period, setPeriod] = useState("current");
  const [status, setStatus] = useState(item.key === beforeMetric && base.current.pendingReconciliationCount
    ? "review" : "all");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const filter = { metric: item.key, period, status, search, page, pageSize: 10 };
  const pending = input.trim() !== search;
  useEffect(() => {
    const timer = setTimeout(() => setSearch(input.trim()), 300);
    return () => clearTimeout(timer);
  }, [input]);
  const result = useDashboardQuery("kpis", [base.farmingAreaId, base.crabLotId, range, filter], async signal => {
    const data = await dashboardService.getKpiDetails(base.farmingAreaId, range, base.crabLotId, filter, signal);
    if (!validKpiPage(data, base, filter, item)) throw new Error("Invalid KPI details");
    return data;
  }, { interval: ANALYTICS_MS, daily: true, enabled: !pending });
  useEffect(() => {
    if (result.data && page > 1 && !result.data.items.length) setPage(1);
  }, [page, result.data]);
  return {
    filter, input, setPage, result: pending ? { loading: true, readOnly: true } : result,
    changePeriod(value) {
      setPeriod(value);
      setInput("");
      setSearch("");
      setStatus(item.key === beforeMetric && base[value].pendingReconciliationCount ? "review" : "all");
      setPage(1);
    },
    changeStatus(value) { setStatus(value); setPage(1); },
    changeSearch(value) { setInput(value); setPage(1); },
  };
}
