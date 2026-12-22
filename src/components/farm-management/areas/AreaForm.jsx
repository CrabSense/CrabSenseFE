// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import PropTypes from "prop-types";
import { dimensionKeys, dimensionLimits, floorArea, validDimension } from "@/lib/areaDimensions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import useTranslation from "@/hooks/useTranslation";
import AreaAddressFields from "./AreaAddressFields";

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
].join(" ");

function AreaForm({ form, onChange, disabled = false, needsDimensions, legacySize, location }) {
  const { t, language } = useTranslation();
  const size = needsDimensions ? floorArea(form.lengthMeters, form.widthMeters) : legacySize;

  // ============================
  // HANDLE INPUT CHANGE
  // ============================
  const handleChange = (event) => {
    const { name, value } = event.target;
    onChange(name, value);
  };

  return (
    <div className="space-y-4">
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="area-name" className="text-xs text-[#416573]">
            {t("farmAreas.areaName")}
            <span className="ml-1 text-[#147e75]" aria-hidden="true">*</span>
          </Label>
          <Input
            id="area-name"
            name="name"
            value={form.name ?? ""}
            onChange={handleChange}
            placeholder={t("farmAreas.namePlaceholder")}
            disabled={disabled}
            autoFocus
            required
            className={inputStyles}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="area-location" className="text-xs text-[#416573]">
            {t("farmAreas.areaLocation")}
          </Label>
          <Input
            id="area-location"
            name="location"
            value={form.location ?? ""}
            onChange={handleChange}
            placeholder={t("farmAreas.locationPlaceholder")}
            disabled={disabled}
            className={inputStyles}
          />
        </div>
      </div>

      <AreaAddressFields location={location} form={form} onChange={onChange} disabled={disabled} />

      <fieldset className="min-w-0 space-y-3 rounded-xl border border-[#dcebe8] bg-white/60 p-4">
        <legend className="px-1 text-sm font-semibold text-[#153b56]">{t("farmAreas.dimensions")}</legend>
        <div className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-3">
          {dimensionKeys.map(key => {
            const { min, max } = dimensionLimits[key];
            const range = t("farmAreas.dimensionRange")
              .replace("{min}", min.toLocaleString(language))
              .replace("{max}", max.toLocaleString(language));
            const invalid = form[key] !== "" && !validDimension(key, form[key]);
            const precisionError = invalid && Number(form[key]) >= min && Number(form[key]) <= max;
            const hint = precisionError ? t("farmAreas.dimensionPrecision") : range;
            return (
                <div className="space-y-2" key={key}>
                  <Label htmlFor={key} className="text-xs text-[#416573]">
                    {t(`farmAreas.${key}`)} (m)
                    {needsDimensions && <span className="text-[#147e75]" aria-hidden="true">*</span>}
                  </Label>
                  <Input
                    id={key}
                    name={key}
                    type="number"
                    inputMode="decimal"
                    min={min}
                    max={max}
                    step="0.001"
                    required={needsDimensions}
                    disabled={disabled}
                    value={form[key]}
                    onChange={handleChange}
                    aria-describedby={`${key}-hint`}
                    aria-invalid={invalid}
                    onInput={event => event.currentTarget.setCustomValidity("")}
                    onInvalid={event => {
                      if (invalid) event.currentTarget.setCustomValidity(hint);
                    }}
                    className={inputStyles}
                  />
                  <p id={`${key}-hint`} aria-live="polite"
                    className={invalid ? "text-xs font-medium text-red-700" : "text-xs text-[#526f79]"}>
                    {hint}
                  </p>
                </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dcebe8] pt-3">
          <label htmlFor="area-size" className="text-xs text-[#416573]">
            {t("farm.areaSize")} · {t(needsDimensions ? "farmAreas.autoSize" : "farmAreas.savedSize")}
          </label>
          <output id="area-size" htmlFor="lengthMeters widthMeters" className="font-semibold tabular-nums text-[#106a62]">
            {size == null ? "—" : size.toLocaleString(language, { maximumFractionDigits: 2 }) + " m²"}
          </output>
        </div>
        {!needsDimensions && <p className="text-xs text-[#526f79]">{t("farmAreas.measureHint")}</p>}
      </fieldset>

      {/* ESTABLISHED DATE */}
      <div className="space-y-2">
        <Label htmlFor="area-established" className="text-xs text-[#416573]">
          {t("farm.established")}
        </Label>

        <Input
          id="area-established"
          name="establishedAt"
          type="date"
          value={form.establishedAt ?? ""}
          disabled
          readOnly
          className={`${inputStyles} scheme-dark disabled:opacity-70`}
        />
      </div>

      {/* ============================
          DESCRIPTION
         ============================ */}
      <div className="space-y-2">
        <Label htmlFor="area-description" className="text-xs text-[#416573]">
          {t("farm.descriptionLabel")}
        </Label>

        <Textarea
          id="area-description"
          name="description"
          value={form.description ?? ""}
          onChange={handleChange}
          placeholder={t("farmAreas.descriptionPlaceholder")}
          rows={4}
          disabled={disabled}
          className={`${inputStyles} min-h-24 resize-y`}
        />
      </div>
    </div>
  );
}

AreaForm.propTypes = {
  form: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  needsDimensions: PropTypes.bool.isRequired,
  legacySize: PropTypes.number,
  location: PropTypes.object.isRequired,
};

export default AreaForm;
