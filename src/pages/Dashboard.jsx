// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.

import { useEffect, useMemo, useState } from "react";
import useSelectedArea from "../hooks/useSelectedArea";
import useDashboard from "../hooks/useDashboard";
import useRasWater from "../hooks/useRasWater";
import dashboardService from "../services/dashboardService";
import {
  currentDashboardPeriodValue,
  getDashboardPeriodRange,
} from "../utils/dashboardPeriod";

import PageReveal from "../components/ui/PageReveal";

import DashboardHeader from "../components/dashboard/DashboardHeader";
import DashboardLoading from "../components/dashboard/DashboardLoading";
import DashboardError from "../components/dashboard/DashboardError";

import StatsGrid from "../components/dashboard/stats/StatsGrid";
import KpiSummary from "../components/dashboard/stats/KpiSummary";

import EnvironmentGrid from "../components/monitoring/environment/EnvironmentGrid";

function Dashboard() {
  // Mặc định hiển thị toàn bộ dữ liệu; tuần/tháng chỉ áp dụng khi người dùng chọn.
  const [periodType, setPeriodType] = useState("all");
  const [periodValue, setPeriodValue] = useState("");
  const [crabLotId, setCrabLotId] = useState("");
  const [crabLots, setCrabLots] = useState([]);
  const [crabLotsLoading, setCrabLotsLoading] = useState(true);
  const [crabLotsError, setCrabLotsError] = useState(null);
  useEffect(() => {
    let active = true;
    dashboardService.getCrabLots()
      .then((lots) => {
        if (active) setCrabLots(lots);
      })
      .catch((err) => {
        if (active) setCrabLotsError(err?.message || "Unable to load crab lots.");
      })
      .finally(() => {
        if (active) setCrabLotsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);
  const { selectedAreaId, selectedArea, areasLoading } = useSelectedArea();
  const availableCrabLots = crabLots.filter((lot) =>
    !selectedAreaId || lot.farmingAreaIds?.includes(selectedAreaId)
  );
  const effectiveCrabLotId = availableCrabLots.some(
    (lot) => lot.id === crabLotId
  ) ? crabLotId : "";
  const waterArea = !areasLoading && selectedArea?.id === selectedAreaId ? selectedAreaId : null;
  const ras = useRasWater(waterArea);
  const periodRange = useMemo(
    () => periodType === "all"
      ? null
      : getDashboardPeriodRange(periodType, periodValue),
    [periodType, periodValue]
  );

  const {
    overview,
    loading,
    refreshing,
    error,
    reload,
  } = useDashboard(selectedAreaId, periodRange, effectiveCrabLotId);

  function changePeriodType(nextType) {
    setPeriodType(nextType);
    setPeriodValue(
      nextType === "all"
        ? ""
        : currentDashboardPeriodValue(nextType)
    );
  }

  if (loading) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
        <DashboardLoading />
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
        <DashboardError
          message={error}
          onRetry={reload}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
      {/* 1. DASHBOARD HEADER */}
      <PageReveal delay={0}>
        <DashboardHeader
          lastUpdated={overview?.lastUpdated}
          onRefresh={reload}
          refreshing={refreshing}
        />
      </PageReveal>

      {/* 2. OVERVIEW KPI */}
      <PageReveal delay={90}>
        <StatsGrid overview={overview} />
      </PageReveal>

      {/* 3. KPI SUMMARY FROM BACKEND */}
      <PageReveal delay={130}>
        <KpiSummary
          summary={overview?.kpiSummary}
          periodType={periodType}
          periodValue={periodValue}
          periodMaxValue={periodType === "all"
            ? ""
            : currentDashboardPeriodValue(periodType)}
          crabLots={availableCrabLots}
          crabLotId={effectiveCrabLotId}
          crabLotsLoading={crabLotsLoading}
          crabLotsError={crabLotsError}
          onPeriodTypeChange={changePeriodType}
          onPeriodValueChange={setPeriodValue}
          onCrabLotChange={setCrabLotId}
        />
      </PageReveal>

      {/* Actual scoped readings, never the legacy operational health score. */}
      <PageReveal delay={170}>
        <EnvironmentGrid readings={ras.readings} now={ras.now} areaId={waterArea} showDevices={false} />
        <p className="mb-5 text-xs text-[#526f79]">
          Điểm sức khỏe tổng hợp tạm không hiển thị vì chưa có hợp đồng xác minh chất lượng nước.
        </p>
      </PageReveal>
    </main>
  );
}

export default Dashboard;
