// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.

import { Progress } from "@/components/ui/progress";
import useAnimatedHealthValue from "@/hooks/useAnimatedHealthValue";

function HealthProgress({
  label,
  value,
  delay = 0,
}) {
  const numericValue = Number(value);

  const hasValidValue =
    value !== null &&
    value !== undefined &&
    value !== "" &&
    Number.isFinite(numericValue);

  const safeValue = hasValidValue
    ? Math.min(Math.max(numericValue, 0), 100)
    : 0;

  const animatedValue = useAnimatedHealthValue(
    safeValue,
    {
      delay,
      duration: 750,
    }
  );

  const displayedValue = hasValidValue
    ? Number(animatedValue.toFixed(1))
    : null;

  return (
    <div className="flex w-full flex-col gap-2.5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium text-[#526f79]">
          {label}
        </span>

        <strong
          className="text-sm font-semibold tabular-nums text-[#153b56]"
          aria-label={
            hasValidValue
              ? `${safeValue}%`
              : "No data"
          }
        >
          <span aria-hidden="true">
            {hasValidValue
              ? `${displayedValue}%`
              : "—"}
          </span>
        </strong>
      </div>

      <Progress
        value={hasValidValue ? animatedValue : 0}
        max={100}
        aria-label={label}
        className={[
          "h-2 w-full",
          "rounded-full bg-[#edf6f3]",
          "[&>div]:bg-[#147e75]",
          "[&>div]:transition-none",
        ].join(" ")}
      />
    </div>
  );
}

export default HealthProgress;
