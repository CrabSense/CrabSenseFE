// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { Gauge } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Progress } from "@/components/ui/progress";

import useTranslation from "../../../hooks/useTranslation";

import useAnimatedHealthValue from "@/hooks/useAnimatedHealthValue";
import { efficiencyRate } from "../../../services/efficiencyContract.js";

// ============================================
// TONE STYLES
// ============================================

const toneStyles = {
  good: {
    text: "text-[#147e75]",
    progress: "[&_[data-slot=progress-indicator]]:bg-[#147e75]",
  },

  bio: {
    text: "text-[#1f6fb5]",
    progress: "[&_[data-slot=progress-indicator]]:bg-[#1f6fb5]",
  },

  danger: {
    text: "text-[#b93838]",
    progress: "[&_[data-slot=progress-indicator]]:bg-[#b93838]",
  },
};

// ============================================
// RATE HELPERS
// ============================================

function clampProgress(value) {
  return Math.min(Math.max(value, 0), 100);
}

// ============================================
// ANIMATED EFFICIENCY ROW
// ============================================

function EfficiencyRateRow({
  label,
  value,
  tone = "good",
  index = 0,
  noDataText,
}) {
  const rate = efficiencyRate(value);

  const styles = toneStyles[tone] ?? toneStyles.good;

  const progressTarget = rate === null ? 0 : clampProgress(rate);

  // Same animation value controls both the
  // displayed percentage and progress bar.
  const animatedProgress = useAnimatedHealthValue(progressTarget, {
    delay: 200 + index * 110,
    duration: 850,
  });

  const displayedRate = rate === null ? "—" : `${animatedProgress.toFixed(1)}%`;

  const finalRate = rate === null ? noDataText : `${rate.toFixed(1)}%`;

  return (
    <div className="space-y-2.5">
      {/* LABEL AND ANIMATED VALUE */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#526f79]">{label}</span>

        <strong
          className={[
            "text-sm font-semibold tabular-nums",
            rate === null ? "text-[#526f79]" : styles.text,
          ].join(" ")}
          aria-label={finalRate}
        >
          <span aria-hidden="true">{displayedRate}</span>
        </strong>
      </div>

      {/* ANIMATED PROGRESS BAR */}
      {rate !== null && <Progress
        value={animatedProgress}
        max={100}
        aria-label={`${label}: ${finalRate}`}
        className={[
          "h-2.5 bg-[#edf6f3]",
          "[&_[data-slot=progress-indicator]]:transition-none",
          styles.progress,
        ].join(" ")}
      />}
    </div>
  );
}

// ============================================
// EFFICIENCY PANEL
// ============================================

function EfficiencyPanel({ data }) {
  const { t } = useTranslation();

  if (!data) return null;

  const rows = [
    {
      key: "survivalRate",
      value: data.survivalRate,
      tone: "good",
    },
    {
      key: "moltingRate",
      value: data.moltingRate,
      tone: "bio",
    },
    {
      key: "harvestRate",
      value: data.harvestRate,
      tone: "bio",
    },
    {
      key: "mortalityRate",
      value: data.mortalityRate,
      tone: "danger",
    },
  ];

  return (
    <Card
      className={[
        "h-full min-w-0 gap-0 overflow-hidden",
        "rounded-2xl border",
        "border-[#dcebe8]",
        "bg-[#ffffff] py-0 shadow-none",
      ].join(" ")}
    >
      {/* ======================================
          HEADER
         ====================================== */}

      <CardHeader className="p-6 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#147e75]">
              {t("analytics.operationsCategory")}
            </p>

            <CardTitle className="text-lg font-semibold text-[#153b56]">
              {t("analytics.operationalEfficiency")}
            </CardTitle>

            <p className="mt-2 text-xs leading-relaxed text-[#526f79]">
              {t("analytics.efficiencyDescription")}
            </p>
          </div>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#147e75]/15 bg-[#147e75]/[0.06] text-[#147e75]">
            <Gauge size={19} aria-hidden="true" />
          </div>
        </div>
      </CardHeader>

      {/* ======================================
          CONTENT
         ====================================== */}

      <CardContent className="flex flex-1 flex-col justify-center px-6 pb-6">
        <div className="space-y-6">
          {rows.map((row, index) => (
            <EfficiencyRateRow
              key={row.key}
              label={t(`analytics.${row.key}`)}
              value={row.value}
              tone={row.tone}
              index={index}
              noDataText={t("analytics.noData")}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default EfficiencyPanel;
