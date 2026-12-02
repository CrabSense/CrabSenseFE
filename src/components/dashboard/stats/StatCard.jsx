// 2026-12-03 02:15 (+07): icon tile nhiều màu (xanh dương/ngọc/lá/đỏ), chữ mờ icon nền, bóng mềm.
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { Card, CardContent } from "@/components/ui/card";

import AnimatedKpiValue from "./AnimatedKpiValue";

import { useRevealActive } from "@/components/ui/PageReveal";

const toneStyles = {
  default: {
    icon: "text-[#1f6fb5]",
    iconBackground: "bg-gradient-to-br from-[#e6f2fb] to-[#cfe5f6]",
    iconBorder: "border-[#bcd9ef]",
    value: "text-[#153b56]",
    badge: "text-[#526f79] bg-[#edf6f3]",
    line: "bg-[#526f79]",
  },

  bio: {
    icon: "text-[#147e75]",
    iconBackground: "bg-gradient-to-br from-[#e1f6ef] to-[#c4ebdd]",
    iconBorder: "border-[#a9dccb]",
    value: "text-[#147e75]",
    badge: "text-[#147e75] bg-[#147e75]/10",
    line: "bg-[#147e75]",
  },

  success: {
    icon: "text-[#1a8a5a]",
    iconBackground: "bg-gradient-to-br from-[#e7f7e6] to-[#cdeccb]",
    iconBorder: "border-[#b4dfb1]",
    value: "text-[#153b56]",
    badge: "text-[#1a8a5a] bg-[#1a8a5a]/10",
    line: "bg-[#1a8a5a]",
  },

  danger: {
    icon: "text-[#b93838]",
    iconBackground: "bg-gradient-to-br from-[#fdeaea] to-[#f8d0d0]",
    iconBorder: "border-[#f0bcbc]",
    value: "text-[#b93838]",
    badge: "text-[#b93838] bg-red-500/10",
    line: "bg-[#b93838]",
  },
};

function StatCard({
  label,
  value,
  numericValue,
  formatValue,
  description,
  icon: Icon,
  tone = "default",
  accentText,
  index = 0,
}) {
  const styles = toneStyles[tone] ?? toneStyles.default;

  const isRevealActive = useRevealActive();

  // Stagger individual cards after the parent
  // Dashboard PageReveal has started.
  const cardDelay = 100 + index * 65;

  // The number starts counting after the card
  // has become partially visible.
  const numberDelay = 260 + index * 65;

  return (
    <Card
      className={[
        isRevealActive ? "kpi-card-reveal" : "",
        "group relative h-full min-w-0",

        // Card appearance
        "overflow-hidden rounded-2xl",
        "border border-[#dcebe8]",
        "bg-[#ffffff] py-0",
        "shadow-none",

        // Hover animation
        "transition-[background-color,border-color,box-shadow,transform]",
        "duration-[220ms]",
        "ease-out",
        "motion-reduce:transition-none",

        "hover:-translate-y-1",
        "hover:border-[#147e75]/30",
        "hover:bg-[#f7fbfa]",
        "hover:shadow-[0_14px_34px_rgba(20,126,117,0.16)]",
      ].join(" ")}
      style={{
        animationDelay: `${cardDelay}ms`,
      }}
    >
      <CardContent className="relative flex h-full flex-col gap-5 p-5">
        {Icon && (
          <Icon
            aria-hidden="true"
            strokeWidth={1.4}
            className={["pointer-events-none absolute -bottom-3 -right-3 h-28 w-28 opacity-[0.07]", styles.icon].join(" ")}
          />
        )}
        {/* ====================================
            ICON AND STATUS BADGE
           ==================================== */}

        <div className="flex items-start justify-between gap-3">
          <div
            className={[
              "flex h-11 w-11 shrink-0",
              "items-center justify-center",
              "rounded-xl border",

              styles.iconBackground,
              styles.iconBorder,
              styles.icon,

              "transition-[background-color,border-color]",
              "duration-200 ease-out",
            ].join(" ")}
          >
            {Icon && <Icon size={21} strokeWidth={1.9} aria-hidden="true" />}
          </div>

          {accentText && (
            <span
              className={[
                "rounded-full px-2.5 py-1",
                "text-[10px] font-bold",
                "tracking-wider",

                styles.badge,
              ].join(" ")}
            >
              {accentText}
            </span>
          )}
        </div>

        {/* ====================================
            KPI INFORMATION
           ==================================== */}

        <div className="flex flex-1 flex-col gap-1.5">
          {/* LABEL */}
          <p className="text-xs font-semibold uppercase tracking-wider text-[#526f79]">
            {label}
          </p>

          {/* ANIMATED VALUE */}
          <strong
            className={[
              "block min-w-0 break-words",
              "text-3xl font-bold",
              "tracking-tight tabular-nums",
              styles.value,
            ].join(" ")}
          >
            <span className="inline-grid max-w-full align-bottom">
              {/* Invisible value reserves final text width.
                  Prevents layout shift while counting. */}
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1"
              >
                {value ?? "—"}
              </span>

              <span
                aria-label={String(value ?? "—")}
                className="col-start-1 row-start-1"
              >
                <AnimatedKpiValue
                  value={value}
                  numericValue={numericValue}
                  formatValue={formatValue}
                  delay={numberDelay}
                  duration={700}
                />
              </span>
            </span>
          </strong>

          {/* DESCRIPTION */}
          {description && (
            <p className="text-xs leading-relaxed text-[#64818b]">
              {description}
            </p>
          )}
        </div>

        {/* ====================================
            BOTTOM ACCENT LINE
           ==================================== */}

        <div className="h-[3px] overflow-hidden rounded-full bg-[#edf6f3]">
          <div
            className={[
              "h-full w-1/3 rounded-full",
              "transition-[width]",
              "duration-[350ms]",
              "ease-out",
              "group-hover:w-2/3",

              styles.line,
            ].join(" ")}
          />
        </div>
      </CardContent>
    </Card>
  );
}

export default StatCard;
