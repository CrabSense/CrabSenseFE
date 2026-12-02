// 2026-12-03 02:25 (+07): thẻ KPI bố cục ngang (icon trái, số liệu giữa, hình minh hoạ phải: vòng %, thanh mức), thẻ cảnh báo tô đỏ nhạt có nút xem chi tiết. Không dùng số liệu giả.
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { Card, CardContent } from "@/components/ui/card";

import AnimatedKpiValue from "./AnimatedKpiValue";

import { useRevealActive } from "@/components/ui/PageReveal";

const toneStyles = {
  default: {
    icon: "text-[#153b56]",
    iconBackground: "bg-[#edf6f3]",
    iconBorder: "border-[#dcebe8]",
    value: "text-[#153b56]",
    badge: "text-[#526f79] bg-[#edf6f3]",
    line: "bg-[#526f79]",
  },

  bio: {
    icon: "text-[#147e75]",
    iconBackground: "bg-[#147e75]/10",
    iconBorder: "border-[#147e75]/15",
    value: "text-[#147e75]",
    badge: "text-[#147e75] bg-[#147e75]/10",
    line: "bg-[#147e75]",
  },

  success: {
    icon: "text-[#1a8a5a]",
    iconBackground: "bg-[#1a8a5a]/10",
    iconBorder: "border-[#1a8a5a]/15",
    value: "text-[#153b56]",
    badge: "text-[#1a8a5a] bg-[#1a8a5a]/10",
    line: "bg-[#1a8a5a]",
  },

  danger: {
    icon: "text-[#b93838]",
    iconBackground: "bg-red-500/10",
    iconBorder: "border-red-500/20",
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
  visual = null,
  action = null,
  index = 0,
}) {
  const styles = toneStyles[tone] ?? toneStyles.default;
  const isRevealActive = useRevealActive();
  const cardDelay = 100 + index * 65;
  const numberDelay = 260 + index * 65;
  const isDanger = tone === "danger";

  return (
    <Card
      className={[
        isRevealActive ? "kpi-card-reveal" : "",
        "group relative h-full min-w-0 overflow-hidden rounded-2xl border py-0 shadow-none",
        isDanger
          ? "border-[#f3cfcf] bg-gradient-to-r from-[#fff7f7] to-[#fdecec]"
          : "border-[#dcebe8] bg-[#ffffff]",
        "transition-[border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none",
        "hover:shadow-[0_8px_24px_rgba(22,72,80,0.08)]",
      ].join(" ")}
      style={{ animationDelay: `${cardDelay}ms` }}
    >
      <CardContent className="flex h-full items-center gap-4 p-5">
        <div
          className={[
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
            styles.iconBackground,
            styles.icon,
          ].join(" ")}
        >
          {Icon && <Icon size={22} strokeWidth={1.9} aria-hidden="true" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[13px] font-semibold text-[#526f79]">{label}</p>
            {accentText && (
              <span className={["rounded-full px-2 py-0.5 text-[10px] font-bold", styles.badge].join(" ")}>
                {accentText}
              </span>
            )}
          </div>

          <strong
            className={["mt-1 block min-w-0 break-words text-3xl font-bold tracking-tight tabular-nums", styles.value].join(" ")}
          >
            <span className="inline-grid max-w-full align-bottom">
              <span aria-hidden="true" className="invisible col-start-1 row-start-1">
                {value ?? "—"}
              </span>
              <span aria-label={String(value ?? "—")} className="col-start-1 row-start-1">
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

          {description && <p className="mt-0.5 text-xs text-[#64818b]">{description}</p>}
        </div>

        {(visual || action) && (
          <div className="flex shrink-0 flex-col items-end justify-between gap-3 self-stretch">
            {visual}
            {action}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default StatCard;
