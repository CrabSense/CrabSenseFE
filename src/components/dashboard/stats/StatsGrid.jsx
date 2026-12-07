// 2026-12-03 02:30 (+07): lưới KPI 2 hàng (3 + 2 thẻ rộng); vòng % hộp hoạt động và thanh mức IoT tính từ số liệu thật; nút xem chi tiết cảnh báo.

import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import {
  Box,
  Activity,
  Boxes,
  TriangleAlert,
  Wifi,
} from "lucide-react";

import StatCard from "./StatCard";

import {
  formatNumber,
  formatPercentage,
} from "../../../utils/dashboardHelpers";

import useTranslation from "@/hooks/useTranslation";

function validNumber(value) {
  return (
    value !== null &&
    value !== undefined &&
    value !== "" &&
    Number.isFinite(Number(value))
  );
}

function numberDisplay(value) {
  return validNumber(value)
    ? formatNumber(value)
    : "—";
}

function percentageDisplay(value) {
  return validNumber(value)
    ? formatPercentage(value)
    : "—";
}

function RingGauge({ percent }) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" role="img" aria-label={`${Math.round(p)}%`}>
      <circle cx="38" cy="38" r={r} fill="none" stroke="#e4f1ed" strokeWidth="8" />
      <circle
        cx="38" cy="38" r={r} fill="none" stroke="#147e75" strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${(p / 100) * c} ${c}`} transform="rotate(-90 38 38)"
      />
      <text x="38" y="43" textAnchor="middle" fontSize="15" fontWeight="700" fill="#153b56">{Math.round(p)}%</text>
    </svg>
  );
}

function LevelBars({ percent }) {
  const total = 12;
  const filled = Math.round((Math.max(0, Math.min(100, Number(percent) || 0)) / 100) * total);
  return (
    <div className="flex h-12 items-end gap-1" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={["w-1.5 rounded-sm", i < filled ? "bg-[#147e75]" : "bg-[#dcebe8]"].join(" ")}
          style={{ height: `${28 + (i / (total - 1)) * 72}%` }}
        />
      ))}
    </div>
  );
}

function StatsGrid({ overview }) {
  const { t } = useTranslation();

  if (!overview) return null;

  const hasOpenAlerts = validNumber(overview.openAlerts);
  const alertCount = hasOpenAlerts
    ? Number(overview.openAlerts)
    : null;

  const alertTone =
    alertCount === null
      ? "default"
      : alertCount > 0
        ? "danger"
        : "success";

  return (
    <section
      aria-label={t("dashboard.kpiAria")}
      className={[
        "mb-6 grid min-w-0 gap-5",
        "grid-cols-1",
        "md:grid-cols-6",
        "[&>*]:md:col-span-3 [&>*]:xl:col-span-2",
        "[&>*:nth-child(n+4)]:xl:col-span-3",
      ].join(" ")}
    >
      {/* 1. TOTAL BOXES */}
      <StatCard
        label={t("dashboard.totalBoxes")}
        value={numberDisplay(overview.totalBoxes)}
        numericValue={
          validNumber(overview.totalBoxes)
            ? Number(overview.totalBoxes)
            : null
        }
        formatValue={numberDisplay}
        description={t("dashboard.registeredBoxes")}
        icon={Box}
        tone="default"
        index={0}
      />

      {/* 2. TOTAL CRABS */}
      <StatCard
        label={t("dashboard.totalCrabs")}
        value={numberDisplay(overview.totalCrabs)}
        numericValue={
          validNumber(overview.totalCrabs)
            ? Number(overview.totalCrabs)
            : null
        }
        formatValue={numberDisplay}
        description={t("dashboard.totalCrabsDescription")}
        icon={Activity}
        tone="bio"
        index={1}
      />

      {/* 3. ACTIVE BOXES */}
      <StatCard
        label={t("dashboard.activeBoxes")}
        value={numberDisplay(overview.activeBoxes)}
        numericValue={
          validNumber(overview.activeBoxes)
            ? Number(overview.activeBoxes)
            : null
        }
        formatValue={numberDisplay}
        description={t("dashboard.activeBoxesDescription")}
        icon={Boxes}
        tone="success"
        visual={
          validNumber(overview.activeBoxes) && Number(overview.totalBoxes) > 0 ? (
            <RingGauge percent={(Number(overview.activeBoxes) / Number(overview.totalBoxes)) * 100} />
          ) : null
        }
        index={2}
      />

      {/* 4. OPEN ALERTS */}
      <StatCard
        label={t("dashboard.openAlerts")}
        value={numberDisplay(overview.openAlerts)}
        numericValue={alertCount}
        formatValue={numberDisplay}
        description={
          alertCount === null
            ? "Alert data unavailable"
            : alertCount > 0
              ? t("dashboard.requiresAttention")
              : t("dashboard.noActiveAlerts")
        }
        icon={TriangleAlert}
        tone={alertTone}
        accentText={
          alertCount === null
            ? undefined
            : alertCount > 0
              ? t("dashboard.action")
              : t("dashboard.clear")
        }
        action={
          alertCount > 0 ? (
            <Link
              to="/alerts"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#f0bcbc] bg-white px-3.5 py-1.5 text-xs font-bold text-[#b93838] no-underline hover:bg-[#fff1f1]"
            >
              {t("dashboard.viewDetails")}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          ) : null
        }
        index={3}
      />

      {/* 5. IOT ONLINE */}
      <StatCard
        label={t("dashboard.iotOnline")}
        value={percentageDisplay(overview.iotOnlinePercentage)}
        numericValue={
          validNumber(overview.iotOnlinePercentage)
            ? Number(overview.iotOnlinePercentage)
            : null
        }
        formatValue={percentageDisplay}
        description={t("dashboard.connectedDevices")}
        icon={Wifi}
        tone="bio"
        visual={validNumber(overview.iotOnlinePercentage) ? <LevelBars percent={overview.iotOnlinePercentage} /> : null}
        index={4}
      />
    </section>
  );
}

export default StatsGrid;
