// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import LotComparison from "../components/analytics/LotComparison";
import { kpiPath } from "../components/dashboard/stats/productionKpis";

import useAnalytics from "../hooks/useAnalytics";
import useSelectedArea from "../hooks/useSelectedArea";
import useTranslation from "../hooks/useTranslation";
import useDashboardLots from "../hooks/useDashboardLots";

import PageReveal from "../components/ui/PageReveal";

import AnalyticsHeader from "../components/analytics/AnalyticsHeader";
import AnalyticsDateFilter from "../components/analytics/filters/AnalyticsDateFilter";
import AnalyticsKpiGrid from "../components/analytics/kpi/AnalyticsKpiGrid";

import HarvestTrendChart from "../components/analytics/harvest/HarvestTrendChart";
import SurvivalPanel from "../components/analytics/survival/SurvivalPanel";
import MoltingPanel from "../components/analytics/molting/MoltingPanel";
import EfficiencyPanel from "../components/analytics/operations/EfficiencyPanel";

import AnalyticsLoading from "../components/analytics/AnalyticsLoading";
import AnalyticsError from "../components/analytics/AnalyticsError";

// ============================================
// DATE HELPERS
// ============================================

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getDefaultFromDate() {
  const date = new Date();

  date.setDate(date.getDate() - 30);

  return formatLocalDate(date);
}

function getToday() {
  return formatLocalDate(new Date());
}

// ============================================
// ANALYTICS PAGE
// ============================================

function Analytics() {
  const [params] = useSearchParams();
  return params.get("view") === "compare-lots" ? <LotComparison /> : <AnalyticsOverview />;
}

function AnalyticsOverview() {
  const { t, language } = useTranslation();

  const { selectedAreaId } = useSelectedArea();

  const { state } = useLocation();
  const [params, updateParams] = useSearchParams();
  const from = params.get("fromDate"), to = params.get("toDate");
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const range = validDate(from) && validDate(to) && from <= to
    ? { fromDate: from, toDate: to } : state?.productionRange;
  const [fromDate, setFromDate] = useState(() => range?.fromDate ?? (params.get("periodType") === "all" ? "" : getDefaultFromDate()));
  const [toDate, setToDate] = useState(() => range?.toDate ?? getToday());
  const crabLotId = params.get("lot") ?? state?.crabLotId ?? "";
  const setCrabLotId = value => {
    const next = new URLSearchParams(params);
    next.set("lot", value);
    updateParams(next, { replace: true });
  };
  const { data: availableCrabLots = [], loading: lotsLoading, failed: crabLotsError,
    reload: reloadLots } = useDashboardLots(selectedAreaId);
  const effectiveCrabLotId = availableCrabLots.some(
    (lot) => lot.id === crabLotId
  ) ? crabLotId : "";
  const blockedLot = !!crabLotId && !effectiveCrabLotId;

  const {
    harvest,
    survival,
    molting,
    efficiency,
    loading,
    refreshing,
    error,
    reload,
  } = useAnalytics({
    farmingAreaId: selectedAreaId,
    fromDate,
    toDate,
    crabLotId: effectiveCrabLotId,
    enabled: !blockedLot,
  });

  // INITIAL LOADING
  if (loading || (blockedLot && lotsLoading)) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
        <AnalyticsLoading />
      </main>
    );
  }

  // API ERROR
  if (blockedLot) return <div role="alert" className="rounded-xl bg-white p-5 text-amber-900">
    {language === "en" ? "Lot unavailable for this area." : "Lô chưa được xác minh trong khu nuôi này."}
    <button className="ml-3 text-teal-700" type="button" onClick={reloadLots}>{t("dashboard.refresh")}</button>
    <button className="ml-3 text-teal-700" type="button" onClick={() => setCrabLotId("")}>{t("dashboard.allCrabLots")}</button>
  </div>;
  if (error) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
        <AnalyticsError
          message={error}
          onRetry={reload}
          refreshing={refreshing}
        />
      </main>
    );
  }

  // ANALYTICS CONTENT
  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
      {/* HEADER */}
      <PageReveal delay={0}>
        <AnalyticsHeader refreshing={refreshing} onRefresh={reload} />
      </PageReveal>

      {/* DATE FILTER */}
      <PageReveal delay={60}>
        <div className="mb-6 flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <AnalyticsDateFilter
            fromDate={fromDate}
            toDate={toDate}
            onFromDateChange={setFromDate}
            onToDateChange={setToDate}
          />

          <label className="grid gap-1 text-xs font-medium text-[#526f79]">
            <span>{t("dashboard.inboundCrabLot")}</span>
            <select
              value={effectiveCrabLotId}
              onChange={(event) => setCrabLotId(event.target.value)}
              disabled={crabLotsError || lotsLoading}
              className="h-10 rounded-lg border border-[#c9dfd9] bg-white px-3 text-sm text-[#153b56] disabled:opacity-60"
            >
              <option value="">{t("dashboard.allCrabLots")}</option>
              {availableCrabLots.map((lot) => (
                <option key={lot.id} value={lot.id}>
                  {lot.lotCode} — {lot.name}
                </option>
              ))}
            </select>
          </label>

          <Link to={kpiPath(selectedAreaId, effectiveCrabLotId, params.get("periodType") || state?.periodType || "month",
            params.get("period") || state?.periodValue, null, true)} className="py-2 font-medium text-[#007665] hover:underline">
            {language === "en" ? "Compare lots" : "So sánh lô cua"} →
          </Link>

          <p className="max-w-md text-xs leading-relaxed text-[#526f79]">
            {t("analytics.dateRangeNote")}
          </p>
        </div>
        {crabLotsError && (
          <p role="alert" className="mb-4 text-xs text-red-700">
            {t("dashboard.crabLotsUnavailable")} <button type="button" onClick={reloadLots}>{t("dashboard.refresh")}</button>
          </p>
        )}
      </PageReveal>

      {/* KPI OVERVIEW */}
      <PageReveal delay={80}>
        <AnalyticsKpiGrid
          survival={survival}
          harvest={harvest}
          molting={molting}
          efficiency={efficiency}
        />
      </PageReveal>

      {/* REPORT CHARTS */}
      <section
        aria-label={t("analytics.reportsAria")}
        className={[
          "grid min-w-0 grid-cols-1",
          "items-stretch gap-5",
          "xl:grid-cols-2",
        ].join(" ")}
      >
        {/* HARVEST TREND */}
        <PageReveal delay={0} className="h-full">
          <HarvestTrendChart data={harvest?.byDate ?? []} />
        </PageReveal>

        {/* SURVIVAL REPORT */}
        <PageReveal delay={80} className="h-full">
          <SurvivalPanel report={survival} />
        </PageReveal>

        {/* MOLTING REPORT */}
        <PageReveal delay={0} className="h-full">
          <MoltingPanel report={molting} />
        </PageReveal>

        {/* EFFICIENCY REPORT */}
        <PageReveal delay={80} className="h-full">
          <EfficiencyPanel data={efficiency} />
        </PageReveal>
      </section>
    </main>
  );
}

export default Analytics;
