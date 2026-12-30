// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import useSelectedArea from "../hooks/useSelectedArea";
import { useDashboardRefresh } from "../hooks/useDashboardRefresh";
import useDashboardLots from "../hooks/useDashboardLots";
import useDashboard from "../hooks/useDashboard";
import { currentDashboardPeriodValue } from "../utils/dashboardPeriod";
import { eligibleLots } from "../components/dashboard/stats/productionKpis";

import PageReveal from "../components/ui/PageReveal";

import DashboardHeader from "../components/dashboard/DashboardHeader";
import DashboardAlerts from "../components/dashboard/DashboardAlerts";
import MoltingReviewPanel from "../components/dashboard/molting-review/MoltingReviewPanel";
import AreaStatusPanel from "../components/dashboard/area-status/AreaStatusPanel";
import ProductionTrendsPanel from "../components/dashboard/production/ProductionTrendsPanel";
import SectionState from "../components/dashboard/states/SectionState";
import states from "../components/dashboard/states/SectionState.module.css";
import DashboardLoading from "../components/dashboard/DashboardLoading";
import DashboardError from "../components/dashboard/DashboardError";

import StatsGrid from "../components/dashboard/stats/StatsGrid";
import KpiSummary from "../components/dashboard/stats/KpiSummary";
import RecentActivities from "../components/dashboard/activities/RecentActivities";

import WaterOverview from "../components/dashboard/water/WaterOverview";
import RasEquipmentOverview from "../components/dashboard/ras-equipment/RasEquipmentOverview";

function Dashboard() {
  const [alertsExpanded, setAlertsExpanded] = useState(true);
  const [params, setParams] = useSearchParams();
  const periodType = ["week", "all"].includes(params.get("periodType")) ? params.get("periodType") : "month";
  const productionRange = ["7d", "12m"].includes(params.get("range")) ? params.get("range") : "30d";
  const periodValue = periodType === "all" ? "" : params.get("period") ?? currentDashboardPeriodValue(periodType);
  const crabLotId = params.get("lot") || "";
  const { selectedAreaId, selectedArea, setSelectedAreaId, areasLoading, areas } = useSelectedArea();
  const { refresh, denied } = useDashboardRefresh();
  const lots = useDashboardLots(selectedAreaId);
  const crabLots = lots.data ?? [];
  const returnToStatus = useRef(false);
  const availableCrabLots = eligibleLots(crabLots, selectedAreaId);
  const waterArea = !areasLoading && selectedArea?.id === selectedAreaId ? selectedAreaId : null;

  const query = useDashboard(selectedAreaId);
  const { overview, loading, refreshing } = query;
  const refreshAll = () => refresh();
  const refreshAlerts = () => refresh(["overview", "areas", "areaDetail", "molting", "moltDetail", "activities", "notifications", "water", "ras", "devices"]);

  useEffect(() => {
    if (!returnToStatus.current || loading || !overview) return;
    const frame = requestAnimationFrame(() => {
      const panel = document.getElementById("dashboard-area-status");
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: "start" });
      returnToStatus.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [loading, overview]);

  function changeAreaFromStatus(id) {
    returnToStatus.current = true;
    setSelectedAreaId(id);
  }

  function changeFilters(changes) {
    const next = new URLSearchParams(params);
    next.set("farmingAreaId", selectedAreaId || "all");
    for (const [key, value] of Object.entries(changes)) {
      if (value == null) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }

  if (denied) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
        <DashboardHeader onRefresh={refreshAll} />
        <DashboardError onRetry={refreshAll} />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
      {/* 1. DASHBOARD HEADER */}
      <PageReveal delay={0}>
        <DashboardHeader
          lastUpdated={overview?.asOfUtc ?? overview?.lastUpdated}
          unavailable={overview?.unavailableSections} loading={loading}
          onRefresh={refreshAll}
        />
      </PageReveal>

      <PageReveal delay={90}>
        <SectionState query={query}><DashboardLoading /></SectionState>
        {overview && <StatsGrid key={selectedAreaId || "all"} overview={overview} areaId={selectedAreaId} areas={areas}
          readOnly={query.readOnly} reload={query.reload}
          alertsExpanded={alertsExpanded}
          onToggleAlerts={() => setAlertsExpanded(current => !current)} />}
        <div className={states.pair}>
          {overview && <div id="dashboard-alerts" hidden={!alertsExpanded}>
            <DashboardAlerts key={selectedAreaId || "all"} overview={overview}
              refreshing={refreshing || query.readOnly} reload={refreshAlerts} />
          </div>}
          {!loading && <MoltingReviewPanel key={"molting-" + (selectedAreaId || "all")}
            initial={overview?.moltingReview} initialReceived={query.received}
            areaId={selectedAreaId} livingCrabs={overview?.livingCrabs} />}
        </div>
      </PageReveal>

      <PageReveal delay={95}>
        <WaterOverview areaId={waterArea} areaCode={waterArea ? selectedArea.code : null}
          areasLoading={areasLoading} />
      </PageReveal>
      <PageReveal delay={100}>
        <RasEquipmentOverview areaId={waterArea} areaCode={waterArea ? selectedArea.code : null}
          areasLoading={areasLoading} />
      </PageReveal>
      <PageReveal delay={110}>
        <AreaStatusPanel key={selectedAreaId || "all"}
          areaId={selectedAreaId} onChangeArea={changeAreaFromStatus} />
      </PageReveal>

      <PageReveal delay={120}>
        <ProductionTrendsPanel key={`${selectedAreaId || "all"}/${productionRange}`}
          areaId={selectedAreaId} areaCode={selectedArea?.code} range={productionRange}
          onRangeChange={range => changeFilters({ range })} />
      </PageReveal>

      {/* 3. KPI SUMMARY FROM BACKEND */}
      <PageReveal delay={130}>
        <KpiSummary
          key={JSON.stringify([selectedAreaId, periodType, periodValue, crabLotId])}
          areaCode={selectedArea?.code}
          areaId={selectedAreaId}
          periodType={periodType}
          periodValue={periodValue}
          periodMaxValue={periodType === "all"
            ? ""
            : currentDashboardPeriodValue(periodType)}
          crabLots={availableCrabLots}
          crabLotId={crabLotId}
          lotsQuery={lots}
          onPeriodTypeChange={periodType => changeFilters({ periodType, period: null })}
          onPeriodValueChange={period => changeFilters({ period })}
          onCrabLotChange={lot => changeFilters({ lot: lot || null })}
        />
      </PageReveal>

      <PageReveal delay={150}>
        <RecentActivities key={selectedAreaId || "all"} areaId={selectedAreaId} areaCode={selectedArea?.code} />
      </PageReveal>

    </main>
  );
}

export default Dashboard;
