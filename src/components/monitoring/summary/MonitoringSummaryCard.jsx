// 2026-12-03 02:40 (+07): thẻ tóm tắt bố cục ngang giống Dashboard (icon tile bên trái, nhãn + số bên phải).
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { validCount } from "../../../services/monitoringInventory";
import { Card, CardContent } from "@/components/ui/card";

import { useRevealActive } from "@/components/ui/PageReveal";

import AnimatedKpiValue from "@/components/dashboard/stats/AnimatedKpiValue";

const toneStyles = {
  default: {
    text: "text-[#153b56]",
    icon: "text-[#147e75]",
    iconBackground: "border-[#147e75]/15 bg-[#147e75]/5",
  },

  healthy: {
    text: "text-[#147e75]",
    icon: "text-[#147e75]",
    iconBackground: "border-[#147e75]/15 bg-[#147e75]/5",
  },

  warning: {
    text: "text-[#b7791f]",
    icon: "text-[#b7791f]",
    iconBackground: "border-amber-500/20 bg-amber-500/10",
  },

  critical: {
    text: "text-[#b93838]",
    icon: "text-[#b93838]",
    iconBackground: "border-red-500/20 bg-red-500/10",
  },

  offline: {
    text: "text-[#526f79]",
    icon: "text-[#526f79]",
    iconBackground: "border-[#dcebe8] bg-[#edf6f3]",
  },
};

function MonitoringSummaryCard({
  label,
  value,
  tone = "default",
  icon: Icon,
  index = 0,
}) {
  const isRevealActive = useRevealActive();

  const hasValidValue = validCount(value);
  const styles = hasValidValue ? (toneStyles[tone] ?? toneStyles.default) : toneStyles.offline;
  const displayValue = hasValidValue ? value : "—";

  const cardDelay = 100 + index * 65;
  const numberDelay = 230 + index * 65;

  return (
    <Card
      className={[
        isRevealActive ? "kpi-card-reveal" : "",

        "group h-full min-w-0 gap-0",
        "rounded-2xl border border-[#dcebe8]",
        "bg-[#ffffff] py-0 shadow-none",

        "transition-[border-color,background-color,box-shadow]",
        "duration-[220ms] ease-out",

        "hover:border-[#147e75]/20",
        "hover:bg-[#f7fbfa]",
        "hover:shadow-[0_10px_30px_rgba(0,0,0,0.12)]",
      ].join(" ")}
      style={{
        animationDelay: `${cardDelay}ms`,
      }}
    >
      <CardContent className="flex h-full items-center gap-4 p-5">
        {/* STATUS ICON */}
        {Icon && (
          <div
            className={[
              "flex h-12 w-12 shrink-0",
              "items-center justify-center",
              "rounded-xl border",
              styles.iconBackground,
            ].join(" ")}
          >
            <Icon size={22} className={styles.icon} aria-hidden="true" />
          </div>
        )}

        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-[#526f79]">{label}</span>

          <strong
            className={[
              "text-2xl font-bold",
              "tracking-tight tabular-nums",
              styles.text,
            ].join(" ")}
          >
            <span className="inline-grid max-w-full align-bottom">
              {/* Reserve width and prevent layout shift */}
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1"
              >
                {displayValue}
              </span>

              <span className="col-start-1 row-start-1">
                <AnimatedKpiValue
                  value={displayValue}
                  numericValue={hasValidValue ? Number(value) : null}
                  formatValue={(number) => Math.round(number).toString()}
                  delay={numberDelay}
                  duration={750}
                />
              </span>
            </span>
          </strong>
        </div>
      </CardContent>
    </Card>
  );
}

export default MonitoringSummaryCard;
