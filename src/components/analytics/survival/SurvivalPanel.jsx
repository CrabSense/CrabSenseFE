// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { HeartPulse } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import useTranslation from "../../../hooks/useTranslation";

import { useRevealActive } from "@/components/ui/PageReveal";

import AnimatedKpiValue from "@/components/dashboard/stats/AnimatedKpiValue";

// ============================================
// HELPERS
// ============================================

function formatCount(value, language) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number.toLocaleString(language === "vi" ? "vi-VN" : "en-US")
    : "—";
}

// ============================================
// ANIMATED POPULATION ITEM
// ============================================

function PopulationItem({ label, value, language, index = 0 }) {
  const isRevealActive = useRevealActive();

  const validNumber =
    value !== null &&
    value !== undefined &&
    value !== "" &&
    Number.isFinite(Number(value));

  const formatValue = (number) => formatCount(number, language);

  return (
    <div
      className={[
        "flex min-w-0 flex-col gap-2",
        "min-h-24 justify-center rounded-xl bg-[#f7fbfa] p-4",
        isRevealActive ? "operation-item-reveal" : "",
      ].join(" ")}
      style={{
        animationDelay: `${350 + index * 80}ms`,
      }}
    >
      <span className="text-xs font-medium text-[#526f79]">{label}</span>

      <strong className="text-2xl font-semibold tabular-nums text-[#153b56]">
        <AnimatedKpiValue
          value={formatCount(value, language)}
          numericValue={validNumber ? value : null}
          formatValue={formatValue}
          delay={440 + index * 80}
          duration={750}
        />
      </strong>
    </div>
  );
}

// ============================================
// SURVIVAL PANEL
// ============================================

function SurvivalPanel({ report }) {
  const { t, language } = useTranslation();

  if (!report) return null;

  const population = [
    {
      key: "total",
      value: report.totalCrabs,
    },
    {
      key: "alive",
      value: report.aliveCrabs,
    },
    {
      key: "dead",
      value: report.deadCrabs,
    },
    {
      key: "harvested",
      value: report.harvestedCrabs,
    },
  ];

  return (
    <Card
      className={[
        "h-full min-w-0 gap-0 rounded-2xl",
        "border border-[#dcebe8]",
        "bg-[#ffffff] py-0 shadow-none",
      ].join(" ")}
    >
      {/* HEADER */}
      <CardHeader className="p-6 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#147e75]">
              {t("analytics.survivalCategory")}
            </p>

            <CardTitle className="text-lg font-semibold text-[#153b56]">
              {t("analytics.populationOutcome")}
            </CardTitle>

            <p className="mt-2 text-xs leading-relaxed text-[#526f79]">
              {t("analytics.populationDescription")}
            </p>
          </div>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#147e75]/15 bg-[#147e75]/[0.06] text-[#147e75]">
            <HeartPulse size={19} aria-hidden="true" />
          </div>
        </div>
      </CardHeader>

      {/* CONTENT */}
      <CardContent className="flex flex-1 items-center px-6 pb-6">
        <div className="grid w-full grid-cols-2 gap-4">
          {population.map((item, index) => (
            <PopulationItem
              key={item.key}
              label={t(`analytics.${item.key}`)}
              value={item.value}
              language={language}
              index={index}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default SurvivalPanel;
