// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { ArrowUpRight } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

import { useRevealActive } from "@/components/ui/PageReveal";

import AnimatedKpiValue from "@/components/dashboard/stats/AnimatedKpiValue";

const toneStyles = {
  default: {
    border: "border-[#dcebe8]",
    value: "text-[#153b56]",
    icon: "border-[#147e75]/10 bg-[#147e75]/[0.06] text-[#147e75]",
  },

  bio: {
    border: "border-[#147e75]/20",
    value: "text-[#147e75]",
    icon: "border-[#147e75]/20 bg-[#147e75]/10 text-[#147e75]",
  },

  warning: {
    border: "border-amber-500/20",
    value: "text-[#b7791f]",
    icon: "border-amber-500/20 bg-amber-500/10 text-[#b7791f]",
  },

  critical: {
    border: "border-red-500/20",
    value: "text-[#b93838]",
    icon: "border-red-500/20 bg-red-500/10 text-[#b93838]",
  },
};

function AnalyticsKpiCard({
  label,
  value,
  numericValue,
  formatValue,
  suffix,
  description,
  icon: Icon,
  tone = "default",
  index = 0,
}) {
  const styles = toneStyles[tone] ?? toneStyles.default;

  const isRevealActive = useRevealActive();

  const displayValue =
    value === null || value === undefined || value === "" ? "—" : value;

  // Stagger cards within the Analytics KPI section.
  const cardDelay = 100 + index * 65;

  // Start numbers after cards begin appearing.
  const numberDelay = 240 + index * 65;

  return (
    <Card
      className={[
        isRevealActive ? "kpi-card-reveal" : "",

        "group relative h-full min-w-0",
        "gap-0 overflow-hidden rounded-2xl",
        "bg-[#ffffff] py-0 shadow-none",

        "transition-[border-color,background-color,box-shadow]",
        "duration-[220ms] ease-out",

        "hover:border-[#147e75]/30",
        "hover:bg-[#f7fbfa]",
        "hover:shadow-[0_10px_30px_rgba(0,0,0,0.15)]",

        styles.border,
      ].join(" ")}
      style={{
        animationDelay: `${cardDelay}ms`,
      }}
    >
      <CardContent className="flex h-full flex-col justify-between gap-5 p-5">
        {/* ====================================
            ICONS
           ==================================== */}

        <div className="flex items-start justify-between gap-3">
          <div
            className={[
              "flex h-11 w-11 shrink-0",
              "items-center justify-center",
              "rounded-xl border",
              styles.icon,
            ].join(" ")}
          >
            {Icon && <Icon size={20} strokeWidth={1.8} aria-hidden="true" />}
          </div>

          <ArrowUpRight
            size={16}
            aria-hidden="true"
            className={[
              "text-[#64818b]",
              "transition-colors duration-200",
              "group-hover:text-[#147e75]",
            ].join(" ")}
          />
        </div>

        {/* ====================================
            KPI CONTENT
           ==================================== */}

        <div className="min-w-0">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[#526f79]">
            {label}
          </p>

          <div className="flex flex-wrap items-baseline gap-1.5">
            {/* ANIMATED NUMBER */}
            <strong
              className={[
                "text-[28px] font-semibold",
                "leading-none tracking-tight",
                "tabular-nums",
                styles.value,
              ].join(" ")}
            >
              <span className="inline-grid max-w-full align-bottom">
                {/* Reserve width to avoid layout shifts */}
                <span
                  aria-hidden="true"
                  className="invisible col-start-1 row-start-1"
                >
                  {displayValue}
                </span>

                <span
                  className="col-start-1 row-start-1"
                  aria-label={String(displayValue)}
                >
                  <AnimatedKpiValue
                    value={displayValue}
                    numericValue={numericValue}
                    formatValue={formatValue}
                    delay={numberDelay}
                    duration={750}
                  />
                </span>
              </span>
            </strong>

            {/* UNIT */}
            {suffix && displayValue !== "—" && (
              <span className="text-xs font-medium text-[#526f79]">
                {suffix}
              </span>
            )}
          </div>

          {/* DESCRIPTION */}
          {description && (
            <p className="mt-3 text-xs leading-relaxed text-[#64818b]">
              {description}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default AnalyticsKpiCard;
