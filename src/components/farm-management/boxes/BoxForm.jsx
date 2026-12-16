import PropTypes from "prop-types";
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

import { BOX_ADMIN_STATUS_OPTIONS } from "@/constants/boxStatuses";

import useTranslation from "@/hooks/useTranslation";

import { translateFarmStatus } from "@/utils/farmTranslations";

// ============================
// BOX STATUS COLORS
// ============================
const statusColors = {
  empty: "text-[#526f79] bg-[#526f79]",
  active: "text-[#147e75] bg-[#147e75]",
  occupied: "text-[#147e75] bg-[#147e75]",
  molting: "text-[#1b7ea8] bg-[#1b7ea8]",
  quarantine: "text-[#b93838] bg-[#b93838]",
  maintenance: "text-[#64818b] bg-[#64818b]",
  harvested: "text-[#6b4fc4] bg-[#6b4fc4]",
  watch: "text-[#b7791f] bg-[#b7791f]",
};

function BoxForm({ form, onChange, disabled = false, isOccupied = false }) {
  const { t } = useTranslation();

  // ============================
  // HANDLE INPUT CHANGE
  // ============================
  const handleChange = (event) => {
    const { name, value } = event.target;

    onChange(name, value);
  };

  // ============================
  // NORMALIZED BOX STATUS
  // ============================
  const status = String(form.status ?? "empty")
    .trim()
    .toLowerCase();

  // Keep status colors based on API values.
  const color = statusColors[status] ?? statusColors.empty;

  const dotColor = color.split(" ")[1];

  // Translate only the displayed status.
  const translatedStatus = translateFarmStatus(
    form.status ?? "empty",
    t,
    "box",
  );

  return (
    <div className="space-y-5">
      {/* ============================
          BOX CODE
         ============================ */}
      <div className="space-y-2">
        <Label htmlFor="box-code" className="text-xs text-[#416573]">
          {t("farm.boxCode")}


        </Label>

        <Input
          id="box-code"
          name="code"
          type="text"
          value={form.code ?? ""}
          readOnly
          aria-readonly="true"
          placeholder="BOX-0001"
          className={[
            "border-[#dcebe8] bg-[#ffffff]",
            "text-[#244b60]",
            "placeholder:text-[#64818b]",
            "focus-visible:border-[#147e75]/40",
            "focus-visible:ring-[#147e75]/15",
          ].join(" ")}
        />
      </div>

      {/* ============================
          BOX STATUS
         ============================ */}
      <div className="space-y-2">
        <Label htmlFor="box-status" className="text-xs text-[#416573]">
          {t("farm.status")}
        </Label>

        {isOccupied ? (
          /* ============================
              OCCUPIED BOX
              STATUS IS READ ONLY
             ============================ */
          <div
            id="box-status"
            className="flex min-h-11 flex-wrap items-center gap-2 rounded-lg border border-[#dcebe8] bg-[#ffffff] px-3 py-2"
            aria-label={`${t("farmBoxes.currentStatus")}: ${translatedStatus}`}
          >
            {/* STATUS COLOR DOT */}
            <span
              className={["h-2 w-2 shrink-0 rounded-full", dotColor].join(" ")}
              aria-hidden="true"
            />

            {/* TRANSLATED STATUS */}
            <Badge
              variant="outline"
              className="border-[#dcebe8] text-[#244b60]"
            >
              {translatedStatus}
            </Badge>

            {/* WORKFLOW EXPLANATION */}
            <span className="text-[11px] leading-relaxed text-[#64818b]">
              {t("farm.boxWorkflowManaged")}
            </span>
          </div>
        ) : (
          /* ============================
              ADMIN STATUS SELECT
             ============================ */
          <select
            id="box-status"
            name="status"
            value={form.status ?? ""}
            onChange={handleChange}
            disabled={disabled}
            className={[
              "flex h-10 w-full rounded-lg border",
              "border-[#dcebe8] bg-[#ffffff]",
              "px-3 text-sm text-[#244b60]",
              "outline-none",
              "focus:border-[#147e75]/40",
              "focus:ring-2 focus:ring-[#147e75]/15",
              "disabled:cursor-not-allowed",
              "disabled:opacity-50",
            ].join(" ")}
          >
            {BOX_ADMIN_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {translateFarmStatus(option.value, t, "box")}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

export default BoxForm;

BoxForm.propTypes = {
  form: PropTypes.object,
  onChange: PropTypes.func,
  disabled: PropTypes.bool,
  isOccupied: PropTypes.bool,
};
