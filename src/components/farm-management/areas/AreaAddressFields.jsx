import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import AddressSearch from "./AddressSearch";
import AreaLocationPreview from "./AreaLocationPreview";
import useTranslation from "@/hooks/useTranslation";
import { addressKeys, addressOptions } from "@/lib/areaAddress";
import farmManagementService from "@/services/farmManagementService";

export default function AreaAddressFields({ form, onChange, disabled, location }) {
  const { t } = useTranslation();
  const [regions, setRegions] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    farmManagementService.getAdministrativeUnits()
      .then(data => { if (active) setRegions(data); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  const options = addressOptions(regions ?? [], form);
  const selectedName = key => options[key].find(item => item.code === form[key])?.name;
  const locality = [selectedName("communeCode"), selectedName("provinceCode")].filter(Boolean);

  return (
    <fieldset className="min-w-0 space-y-3 rounded-xl border border-[#dcebe8] bg-white/60 p-4" disabled={disabled}>
      <legend className="px-1 text-sm font-semibold text-[#153b56]">{t("farmAreas.addressGroup")}</legend>
      {failed ? (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-xs text-red-700">
          {t("farmAreas.addressError")}
          <button type="button" className="font-semibold text-[#106a62] underline underline-offset-2"
            onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>
            {t("farmAreas.addressRetry")}
          </button>
        </p>
      ) : !regions && <p role="status" className="text-xs text-[#526f79]">{t("farmAreas.addressLoading")}</p>}

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        {addressKeys.map(key => (
          <AddressSearch key={key} field={key} form={form} options={options[key]} onChange={onChange} />
        ))}
      </div>

      {form.legacyRegion && !form.regionCode && (
        <p className="break-words text-xs text-[#526f79]">{t("farmAreas.legacyRegion")} · {form.legacyRegion}</p>
      )}
      <div className="space-y-2">
        <AddressSearch field="address" form={form} locality={locality} onChange={onChange} />
        {locality.length === 2 && (
          <p className="break-words text-xs leading-relaxed text-[#106a62]">
            {[form.address.trim(), ...locality].filter(Boolean).join(", ")}
          </p>
        )}
      </div>
      <AreaLocationPreview location={location} disabled={disabled} />
      <p className="text-[11px] text-[#526f79]">
        {t("farmAreas.communeSource")} ·{" "}
        <a className="underline underline-offset-2" href="https://diachiviet.com/du-lieu-mo/" target="_blank" rel="noreferrer">Địa Chỉ Việt</a>
        {" · "}
        <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
      </p>
    </fieldset>
  );
}

AreaAddressFields.propTypes = {
  form: PropTypes.object.isRequired,
  location: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool.isRequired,
};
