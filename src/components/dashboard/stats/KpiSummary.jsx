// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.

import {
    Activity,
    Waves,
    TrendingUp,
    HeartPulse,
    Package,
    Scale,
  } from "lucide-react";
  import useTranslation from "@/hooks/useTranslation";
  import PropTypes from "prop-types";
  
  const panel =
    "rounded-2xl border border-[#dcebe8] bg-[#ffffff] p-5";
  
  const kpis = [
    {
      key: "survivalRate",
      labelKey: "dashboard.survivalToHarvestRate",
      unit: "%",
      icon: HeartPulse,
    },
    {
      key: "moltingRate",
      labelKey: "dashboard.successfulMoltingRate",
      unit: "%",
      icon: Waves,
    },
    {
      key: "harvestRate",
      labelKey: "dashboard.harvestRate",
      unit: "%",
      icon: TrendingUp,
    },
    {
      key: "mortalityRate",
      labelKey: "dashboard.mortalityRate",
      unit: "%",
      icon: Activity,
    },
    {
      key: "moltingAmongHarvestedRate",
      labelKey: "dashboard.moltingAmongHarvestedRate",
      unit: "%",
      icon: Waves,
    },
    {
      key: "totalHarvestWeightKg",
      labelKey: "dashboard.totalHarvestWeightKg",
      unit: " kg",
      icon: Scale,
    },
    {
      key: "frozenInventoryWeightKg",
      labelKey: "dashboard.frozenInventoryWeightKg",
      unit: " kg",
      icon: Package,
    },
  ];
  
  function formatKpi(value, unit) {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      return "—";
    }
  
    const number = Number(value);
  
    if (!Number.isFinite(number)) {
      return "—";
    }
  
    return (
      number.toLocaleString("en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }) + unit
    );
  }
  
  function KpiSummary({
    summary,
    periodType,
    periodValue,
    periodMaxValue,
    crabLots,
    crabLotId,
    crabLotsLoading,
    crabLotsError,
    onPeriodTypeChange,
    onPeriodValueChange,
    onCrabLotChange,
  }) {
    const { t } = useTranslation();

    return (
      <section className={`${panel} mb-5`}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#147e75]">
              FARM PERFORMANCE
            </p>

            <h2 className="mt-2 text-lg font-semibold text-[#153b56]">
              KPI Summary
            </h2>

            <p className="mt-1 text-xs text-[#526f79]">
              {t("dashboard.kpiPeriodDescription")}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-xs font-medium text-[#526f79]">
              <span>{t("dashboard.kpiPeriod")}</span>
              <select
                value={periodType}
                onChange={(event) => onPeriodTypeChange(event.target.value)}
                className="h-10 rounded-lg border border-[#c9dfd9] bg-white px-3 text-sm text-[#153b56]"
              >
                <option value="all">{t("dashboard.allTime")}</option>
                <option value="week">{t("dashboard.week")}</option>
                <option value="month">{t("dashboard.month")}</option>
              </select>
            </label>

            {periodType !== "all" && (
              <label className="grid gap-1 text-xs font-medium text-[#526f79]">
                <span>{periodType === "week"
                  ? t("dashboard.selectWeek")
                  : t("dashboard.selectMonth")}</span>
                <input
                  type={periodType}
                  value={periodValue}
                  max={periodMaxValue}
                  onChange={(event) => {
                    if (
                      event.target.value
                      && event.target.value <= periodMaxValue
                    ) {
                      onPeriodValueChange(event.target.value);
                    }
                  }}
                  required
                  className="h-10 rounded-lg border border-[#c9dfd9] bg-white px-3 text-sm text-[#153b56]"
                />
              </label>
            )}

            <label className="grid gap-1 text-xs font-medium text-[#526f79]">
              <span>{t("dashboard.inboundCrabLot")}</span>
              <select
                value={crabLotId}
                onChange={(event) => onCrabLotChange(event.target.value)}
                disabled={crabLotsLoading || Boolean(crabLotsError)}
                className="h-10 rounded-lg border border-[#c9dfd9] bg-white px-3 text-sm text-[#153b56] disabled:opacity-60"
              >
                <option value="">{t("dashboard.allCrabLots")}</option>
                {crabLots.map((lot) => (
                  <option key={lot.id} value={lot.id}>
                    {lot.lotCode} — {lot.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {crabLotsError && (
          <p role="alert" className="mb-4 text-xs text-red-700">
            {t("dashboard.crabLotsUnavailable")}: {crabLotsError}
          </p>
        )}
  
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((item) => {
            const Icon = item.icon;
  
            const value = summary
              ? summary[item.key]
              : null;
  
            return (
              <div
                key={item.key}
                className="rounded-xl border border-[#c9dfd9] bg-[#f7fbfa] p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-[#526f79]">
                    {item.labelKey ? t(item.labelKey) : item.label}
                  </p>
  
                  <Icon
                    size={17}
                    className="shrink-0 text-[#147e75]"
                  />
                </div>
  
                <p className="mt-3 text-xl font-semibold tabular-nums text-[#153b56]">
                  {formatKpi(value, item.unit)}
                </p>
              </div>
            );
          })}
        </div>
  
        {!summary && (
          <p className="mt-4 text-xs text-[#526f79]">
            KPI Summary is not available for the selected scope.
          </p>
        )}
      </section>
    );
  }
  
KpiSummary.propTypes = {
  summary: PropTypes.object,
  periodType: PropTypes.oneOf(["all", "week", "month"]).isRequired,
  periodValue: PropTypes.string.isRequired,
  periodMaxValue: PropTypes.string.isRequired,
  crabLots: PropTypes.arrayOf(PropTypes.object).isRequired,
  crabLotId: PropTypes.string.isRequired,
  crabLotsLoading: PropTypes.bool.isRequired,
  crabLotsError: PropTypes.string,
  onPeriodTypeChange: PropTypes.func.isRequired,
  onPeriodValueChange: PropTypes.func.isRequired,
  onCrabLotChange: PropTypes.func.isRequired,
};

export default KpiSummary;
  