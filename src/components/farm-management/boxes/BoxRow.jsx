import PropTypes from "prop-types";
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { useEffect, useRef } from "react";

import { AlertTriangle, Circle, Eraser, Pencil } from "lucide-react";

import { TableCell, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import useTranslation from "@/hooks/useTranslation";
import { translateFarmStatus } from "@/utils/farmTranslations";
import BoxQrPreview from "./BoxQrPreview";

const statusStyles = {
  empty: "text-[#526f79] border-[#526f79]/20 bg-[#526f79]/[0.06]",
  active: "text-[#147e75] border-[#147e75]/20 bg-[#147e75]/[0.06]",
  occupied: "text-[#147e75] border-[#147e75]/20 bg-[#147e75]/[0.06]",
  molting: "text-[#1b7ea8] border-[#1b7ea8]/20 bg-[#1b7ea8]/[0.06]",
  quarantine: "text-[#b93838] border-[#b93838]/20 bg-[#b93838]/[0.06]",
  maintenance: "text-[#64818b] border-[#64818b]/20 bg-[#64818b]/[0.06]",
  harvested: "text-[#6b4fc4] border-[#6b4fc4]/20 bg-[#6b4fc4]/[0.06]",
  watch: "text-[#b7791f] border-[#b7791f]/20 bg-[#b7791f]/[0.06]",
};

import { boxHasCrab } from "@/utils/boxOccupancy";

function BoxRow({
  box,
  onEdit,
  onClear,
  index = 0,
  animateEntrance = false,
  onRowSeen,
}) {
  const { t, language } = useTranslation();

  // Preserve the initial animation decision
  // across API refresh and React re-renders.
  const animateOnMountRef = useRef(animateEntrance);
  const animateOnMount = animateOnMountRef.current;

  // Remember this row even if search hides it later.
  useEffect(() => {
    if (box.id != null) {
      onRowSeen?.(String(box.id));
    }
  }, [box.id, onRowSeen]);

  const status = String(box.status ?? "empty")
    .trim()
    .toLowerCase();

  const hasCrab = boxHasCrab(box);
  const cannotClear = hasCrab || status === "empty";

  const statusStyle = statusStyles[status] ?? statusStyles.empty;

  const translatedStatus = translateFarmStatus(status, t, "box");

  const clearTooltip = hasCrab
    ? t("farmBoxes.containsCrab")
    : status === "empty"
      ? t("farmBoxes.alreadyEmpty")
      : t("farmBoxes.clearBox");

  const rowDelay = Math.min(index, 5) * 45;

  return (
    <TableRow
      className={[
        "border-[#dcebe8]",
        "hover:bg-[#e8f5ef]",
        animateOnMount ? "farm-box-row-reveal" : "",
      ].join(" ")}
      style={
        animateOnMount ? { "--box-row-delay": `${rowDelay}ms` } : undefined
      }
    >
      {/* BOX CODE AND NAME */}
      <TableCell className="py-3">
        <div className="min-w-[125px]">
          <strong className="block text-xs font-semibold text-[#153b56]">
            {box.code || "—"}
          </strong>

          <span className="mt-1 block max-w-[180px] truncate text-[11px] text-[#64818b]">
            {box.displayName || box.rowName || t("farm.farmBoxFallback")}
          </span>
        </div>
      </TableCell>

      {/* FARMING ROW */}
      <TableCell className="text-xs text-[#416573]">
        {box.rowCode || box.rowName || "—"}
        <span className="mt-1 block whitespace-nowrap text-[11px] text-[#526f79]">
          {box.tierNumber && box.columnNumber
            ? (language === "en" ? "Tier " : "Tầng ") + box.tierNumber + (language === "en" ? " · Column " : " · Cột ") + box.columnNumber
            : language === "en" ? "Unplaced" : "Chưa xếp"}
        </span>
      </TableCell>

      {/* BOX STATUS */}
      <TableCell>
        <Badge
          variant="outline"
          className={[
            "w-fit gap-1.5 rounded-full",
            "px-2 py-1 text-[10px]",
            "font-medium",
            statusStyle,
          ].join(" ")}
        >
          <Circle size={7} fill="currentColor" aria-hidden="true" />

          {translatedStatus}
        </Badge>
      </TableCell>

      {/* CRAB COUNT */}
      <TableCell className="text-xs tabular-nums text-[#244b60]">
        {box.crabCount ?? 0}
      </TableCell>

      {/* CRAB TAG */}
      <TableCell className="text-xs text-[#416573]">
        {box.crabTag || "—"}
      </TableCell>

      <TableCell>
        {box.id ? (
          <BoxQrPreview key={box.id} boxId={box.id} boxCode={box.code} />
        ) : "—"}
      </TableCell>

      {/* ACTIONS */}
      <TableCell>
        <div className="flex items-center justify-end gap-1.5">
          {(box.alertCount ?? 0) > 0 && (
            <Badge
              variant="outline"
              className="gap-1 border-red-500/20 bg-red-500/[0.06] text-red-300"
            >
              <AlertTriangle size={12} aria-hidden="true" />

              {box.alertCount}
            </Badge>
          )}

          {/* EDIT BOX */}
          {!hasCrab && (<Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onEdit?.(box)}
            className="h-8 gap-1 px-2 text-xs text-[#416573] hover:bg-[#147e75]/10 hover:text-[#147e75]"
          >
            <Pencil size={13} aria-hidden="true" />

            {t("farm.edit")}
          </Button>)}

          {/* CLEAR BOX */}
          {!cannotClear && (<Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onClear?.(box)}
            disabled={cannotClear}
            title={clearTooltip}
            className="h-8 gap-1 px-2 text-xs text-[#b7791f] hover:bg-[#b7791f]/10 hover:text-[#b7791f] disabled:opacity-30"
          >
            <Eraser size={13} aria-hidden="true" />

            {t("farm.clear")}
          </Button>)}
        </div>
      </TableCell>
    </TableRow>
  );
}

export default BoxRow;

BoxRow.propTypes = {
  box: PropTypes.object,
  onEdit: PropTypes.func,
  onClear: PropTypes.func,
  index: PropTypes.number,
  animateEntrance: PropTypes.bool,
  onRowSeen: PropTypes.func,
};
