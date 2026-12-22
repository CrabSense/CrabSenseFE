// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { frameSize, rowFrame } from "@/lib/rowFrame";
import PropTypes from "prop-types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import useTranslation from "@/hooks/useTranslation";

// ============================
// SHARED INPUT STYLES
// ============================
const inputStyles = [
  "border-[#dcebe8]",
  "bg-[#ffffff]",
  "text-[#244b60]",
  "placeholder:text-[#64818b]",
  "focus-visible:border-[#147e75]/40",
  "focus-visible:ring-[#147e75]/15",
  "disabled:cursor-not-allowed",
  "disabled:opacity-50",
].join(" ");

// ============================
// ROW FORM COMPONENT
// ============================
function RowForm({ row, optional, form, onChange, disabled = false }) {
  const { t, language } = useTranslation();
  const frame = rowFrame(form);

  // ============================
  // HANDLE INPUT CHANGE
  // ============================
  const handleChange = (event) => {
    const { name, value } = event.target;

    onChange?.(name, value);
  };

  return (
    <div className="space-y-3">
      {/* ============================
          ROW NAME
         ============================ */}
      <div className="space-y-2">
        <Label htmlFor="row-name" className="text-xs text-[#416573]">
          {t("farmRows.rowName")}

          <span className="ml-1 text-[#147e75]" aria-hidden="true">
            *
          </span>
        </Label>

        <Input
          id="row-name"
          name="name"
          type="text"
          value={form.name ?? ""}
          onChange={handleChange}
          placeholder={t("farmRows.namePlaceholder")}
          disabled={disabled}
          required
          autoFocus
          className={inputStyles}
        />
      </div>

      {/* ============================
          ROW LOCATION
         ============================ */}
      <div className="space-y-2">
        <Label htmlFor="row-location" className="text-xs text-[#416573]">
          {t("farm.location")}
        </Label>

        <Input
          id="row-location"
          name="location"
          type="text"
          value={form.location ?? ""}
          onChange={handleChange}
          placeholder={t("farmRows.locationPlaceholder")}
          disabled={disabled}
          className={inputStyles}
        />
      </div>

      <fieldset className="min-w-0 space-y-3 rounded-xl border border-[#d3e7e4] bg-white p-3.5">
        <legend className="px-1 text-sm font-semibold text-[#153b56]">{t("farmRows.frame")}</legend>
        <div className="grid grid-cols-2 gap-3">
          {["tierCount", "columnCount"].map(field => (
            <div className="min-w-0 space-y-2" key={field}>
              <Label htmlFor={`row-${field}`} className="text-xs text-[#416573]">
                {t(`farmRows.${field}`)}{!optional && <span aria-hidden="true">*</span>}
              </Label>
              <Input type="number" inputMode="numeric" name={field} id={`row-${field}`} min="1" max="500"
                step="1" required={!optional} value={form[field]} onChange={handleChange} disabled={disabled}
                placeholder={field === "tierCount" ? "3" : "5"} className={inputStyles} />
            </div>
          ))}
        </div>
        <div aria-live="polite">
          {frame ? (
            <div className="flex flex-wrap justify-between gap-3 rounded-lg bg-[#edf8f6] p-3 text-[#125d58]">
              <div>
                <p className="mb-1 text-xs">{t("farmRows.frameSize")}</p>
                <output className="text-sm font-semibold tabular-nums">{frameSize(frame, language)}</output>
              </div>
              <div>
                <p className="mb-1 text-xs">{t("farm.capacity")}</p>
                <output id="row-capacity" className="text-sm font-semibold tabular-nums">{frame.capacity} {t("farm.boxes").toLocaleLowerCase(language)}</output>
              </div>
            </div>
          ) : optional ? (
            <p className="text-xs text-[#526f79]">{t("farmRows.oldFrame")} · {t("farm.capacity")} {row.capacity || t("farm.unlimited")}</p>
          ) : <p className="text-xs text-red-700">{t("farmRows.invalidFrame")}</p>}
        </div>
        <p className="text-xs leading-5 text-[#526f79]">{t("farmRows.frameHint")}</p>
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="row-sort-order" className="text-xs text-[#416573]">{t("farm.sortOrder")}</Label>
        <Input id="row-sort-order" name="sortOrder" type="number" min="0" step="1" value={form.sortOrder}
          onChange={handleChange} disabled={disabled} className={inputStyles} />
      </div>

      {/* ============================
          DESCRIPTION
         ============================ */}
      <div className="space-y-2">
        <Label htmlFor="row-description" className="text-xs text-[#416573]">
          {t("farm.descriptionLabel")}
        </Label>

        <Textarea
          id="row-description"
          name="description"
          value={form.description ?? ""}
          onChange={handleChange}
          placeholder={t("farmRows.descriptionPlaceholder")}
          disabled={disabled}
          rows={4}
          className={`${inputStyles} min-h-24 resize-y`}
        />
      </div>
    </div>
  );
}

RowForm.propTypes = {
  row: PropTypes.object,
  optional: PropTypes.bool.isRequired,
  form: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};

export default RowForm;
