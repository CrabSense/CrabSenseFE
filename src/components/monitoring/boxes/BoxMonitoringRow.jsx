// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import PropTypes from "prop-types";
import { useEffect, useRef, useState } from "react";

import { AlertTriangle, Wifi, WifiOff, CircleHelp } from "lucide-react";

import { deviceInventory, validCount } from "../../../services/monitoringInventory";

import { Badge } from "@/components/ui/badge";

import { TableCell, TableRow } from "@/components/ui/table";

import useTranslation from "@/hooks/useTranslation";

import { useRevealActive } from "@/components/ui/PageReveal";

import { operationalBoxStatus } from "../../../services/monitoringAssessment";

// ============================================
// BOX MONITORING ROW
// ============================================

function BoxMonitoringRow({
  box,
  rowId,
  index = 0,
  alreadyRevealed = false,
  onRevealed,
}) {
  const { t } = useTranslation();

  const isSectionVisible = useRevealActive();

  const rowRef = useRef(null);

  const [isRowVisible, setIsRowVisible] = useState(alreadyRevealed);

  // ==========================================
  // SCROLL REVEAL
  // ==========================================

  useEffect(() => {
    if (!isSectionVisible || isRowVisible || alreadyRevealed) {
      return;
    }

    const element = rowRef.current;

    if (!element) return;

    const revealRow = () => {
      setIsRowVisible(true);
      onRevealed?.(rowId);
    };

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      revealRow();
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          revealRow();
          observer.disconnect();
        }
      },
      {
        threshold: 0.05,
        rootMargin: "0px 0px -16px 0px",
      },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [isSectionVisible, isRowVisible, alreadyRevealed, onRevealed, rowId]);

  // ==========================================
  // HEALTH STATUS
  // ==========================================

  const statusKey = operationalBoxStatus(box);
  const statusLabel = t(`monitoring.${statusKey}`);

  // ==========================================
  // DEVICE AND ALERTS
  // ==========================================

  const inventory = deviceInventory(box.devices);
  const deviceOnline = inventory.isOnline;

  const alertCount = validCount(box.alertCount) ? box.alertCount : null;

  const isVisible = alreadyRevealed || isRowVisible;

  // Short stagger for initially visible rows.
  const rowDelay = Math.min(index, 5) * 45;

  return (
    <TableRow
      ref={rowRef}
      className={[
        "border-[#dcebe8]/70",
        "hover:bg-[#e8f5ef]",

        "monitoring-table-row-reveal",
        isVisible ? "is-visible" : "",
      ].join(" ")}
      style={{
        "--row-delay": alreadyRevealed ? "0ms" : `${rowDelay}ms`,

        // Previously revealed rows must remain
        // visible without replaying their animation.
        ...(alreadyRevealed ? { animation: "none", opacity: 1 } : {}),
      }}
    >
      {/* BOX */}
      <TableCell className="px-4 py-4">
        <div className="flex min-w-0 flex-col gap-1">
          <strong className="text-sm font-semibold text-[#153b56]">
            {box.code || "—"}
          </strong>

          <span className="text-xs text-[#526f79]">
            {box.areaName || box.farmName || "—"}

            {" / "}

            {box.rowName || "—"}
          </span>
        </div>
      </TableCell>

      {/* HEALTH */}
      <TableCell className="px-4 py-4">
        <Badge
          variant="outline"
          className={[
            "w-fit rounded-full px-2.5 py-1",
            "text-[10px] font-semibold",
            "border-[#dcebe8] bg-[#edf6f3] text-[#526f79]",
          ].join(" ")}
        >
          {statusLabel}
        </Badge>
      </TableCell>

      {/* Water is referenced from the area's RAS, not measured per box. */}
      <TableCell className="px-4 py-4 text-xs text-[#526f79]">
        Tham chiếu nước chung khu
      </TableCell>

      {/* DEVICE */}
      <TableCell className="px-4 py-4">
        {deviceOnline === true ? (
          <div className="flex items-center gap-2 text-xs font-medium text-[#147e75]">
            <Wifi size={15} aria-hidden="true" />
            {inventory.online}/{inventory.total} {t("monitoring.online")}
          </div>
        ) : deviceOnline === false ? (
          <div className="flex items-center gap-2 text-xs font-medium text-[#b93838]">
            <WifiOff size={15} aria-hidden="true" />
            {t("dashboard.cards.offline")}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-[#526f79]">
            <CircleHelp size={15} aria-hidden="true" />
            {inventory.kind === "empty" ? "—" : t("dashboard.cards.unknown")}
          </div>
        )}
      </TableCell>

      {/* ALERTS */}
      <TableCell className="px-4 py-4">
        <div
          className={[
            "flex items-center gap-2",
            "text-xs font-semibold",

            alertCount > 0 ? "text-[#b93838]" : "text-[#526f79]",
          ].join(" ")}
        >
          {alertCount > 0 && <AlertTriangle size={15} aria-hidden="true" />}

          <span>{alertCount ?? "—"}</span>
        </div>
      </TableCell>
    </TableRow>
  );
}

BoxMonitoringRow.propTypes = {
  box: PropTypes.shape({
    devices: PropTypes.object, alertCount: PropTypes.number, code: PropTypes.string,
    areaName: PropTypes.string, farmName: PropTypes.string, rowName: PropTypes.string,
  }).isRequired,
  rowId: PropTypes.string.isRequired,
  index: PropTypes.number,
  alreadyRevealed: PropTypes.bool,
  onRevealed: PropTypes.func,
};

export default BoxMonitoringRow;
