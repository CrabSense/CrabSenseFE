// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { Card, CardContent } from "@/components/ui/card";

import { useRevealActive } from "@/components/ui/PageReveal";

import AnimatedKpiValue from "@/components/dashboard/stats/AnimatedKpiValue";

const statusStyles = {
  normal: {
    icon: "text-[#147e75]",
    iconBackground: "border-[#147e75]/15 bg-[#147e75]/5",
    accent: "bg-[#147e75]",
  },

  warning: {
    icon: "text-[#b7791f]",
    iconBackground: "border-amber-500/20 bg-amber-500/10",
    accent: "bg-[#b7791f]",
  },

  critical: {
    icon: "text-[#b93838]",
    iconBackground: "border-red-500/20 bg-red-500/10",
    accent: "bg-[#b93838]",
  },

  unknown: {
    icon: "text-[#526f79]",
    iconBackground: "border-[#dcebe8] bg-[#edf6f3]",
    accent: "bg-[#526f79]",
  },
  offline: {
    icon: "text-[#526f79]",
    iconBackground: "border-[#dcebe8] bg-[#edf6f3]",
    accent: "bg-[#526f79]",
  },
};

function EnvironmentCard({
  icon: Icon,
  label,
  value,
  numericValue,
  unit,
  suffix,
  decimals = 1,
  description,
  status = "normal",
  index = 0,
}) {
  const isRevealActive = useRevealActive();

  const styles = statusStyles[status] ?? statusStyles.normal;

  const hasValue = value !== null && value !== undefined && value !== "";

  // Use explicit numericValue for formatted fields
  // such as "85%", otherwise use the raw API value.
  const rawNumeric = numericValue !== undefined ? numericValue : value;

  const parsedNumber = Number(rawNumeric);

  const hasNumericValue =
    rawNumeric !== null &&
    rawNumeric !== undefined &&
    rawNumeric !== "" &&
    Number.isFinite(parsedNumber);

  const displayValue = hasValue ? value : "—";

  const cardDelay = 100 + index * 65;
  const numberDelay = 220 + index * 65;

  const formatAnimatedValue = (number) => number.toFixed(decimals);

  return (
    <Card
      className={[
        isRevealActive ? "kpi-card-reveal" : "",

        "relative h-full min-w-0",
        "overflow-hidden rounded-2xl",
        "border border-[#dcebe8]",
        "bg-[#ffffff] py-0 shadow-none",

        "transition-[border-color,background-color,box-shadow]",
        "duration-[220ms] ease-out",

        "hover:border-[#147e75]/25",
        "hover:bg-[#f7fbfa]",
        "hover:shadow-[0_10px_30px_rgba(0,0,0,0.12)]",
      ].join(" ")}
      style={{
        animationDelay: `${cardDelay}ms`,
      }}
    >
      <CardContent className="flex items-center gap-4 p-5">
        {/* SENSOR ICON */}
        <div
          className={[
            "flex h-12 w-12 shrink-0",
            "items-center justify-center",
            "rounded-xl border",
            styles.iconBackground,
          ].join(" ")}
        >
          {Icon && (
            <Icon size={22} className={styles.icon} aria-hidden="true" />
          )}
        </div>

        {/* SENSOR INFORMATION */}
        <div className="min-w-0 flex-1">
          {/* LABEL */}
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#526f79]">
            {label}
          </p>

          {/* ANIMATED VALUE */}
          <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
            <strong
              className={[
                "text-2xl font-bold tracking-tight",
                "text-[#153b56] tabular-nums",
              ].join(" ")}
            >
              <AnimatedKpiValue
                value={
                  suffix && hasNumericValue
                    ? parsedNumber.toFixed(decimals)
                    : displayValue
                }
                numericValue={hasNumericValue ? parsedNumber : null}
                formatValue={formatAnimatedValue}
                delay={numberDelay}
                duration={750}
              />
            </strong>

            {/* UNIT / SUFFIX */}
            {unit && hasValue && (
              <span className="text-xs text-[#526f79]">{unit}</span>
            )}

            {suffix && hasNumericValue && (
              <span className="text-xs text-[#526f79]">{suffix}</span>
            )}
          </div>

          {/* DESCRIPTION */}
          {description && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#64818b]">
              {description}
            </p>
          )}
        </div>
      </CardContent>

      {/* BOTTOM STATUS ACCENT */}
      <div
        aria-hidden="true"
        className={[
          "absolute bottom-0 left-0",
          "h-[2px] w-full opacity-60",
          styles.accent,
        ].join(" ")}
      />
    </Card>
  );
}

export default EnvironmentCard;
