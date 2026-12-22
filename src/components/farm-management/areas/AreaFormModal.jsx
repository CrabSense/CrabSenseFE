// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { addressKeys, addressValidationError, changeAreaField } from "@/lib/areaAddress";
import { dimensionKeys, hasDimensions, validDimension } from "@/lib/areaDimensions";
import { MapPin, Save, LoaderCircle, X } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";

import { Alert, AlertDescription } from "@/components/ui/alert";

import farmManagementService from "../../../services/farmManagementService";
import useTranslation from "@/hooks/useTranslation";

import AreaForm from "./AreaForm";
import useAreaLocation from "./useAreaLocation";

// ============================
// DATE HELPERS
// ============================
function getTodayLocalDate() {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function toDateInputValue(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString().slice(0, 10);
}

// ============================
// INITIAL FORM STATE
// ============================
function buildInitialForm(area) {
  return {
    name: area?.name ?? "",
    location: area?.location ?? "",
    address: area?.address ?? "",
    legacyRegion: area?.communeCode ? "" : area?.region ?? "",
    ...Object.fromEntries(addressKeys.map(key => [key, area?.[key] ?? ""])),
    lengthMeters: area?.lengthMeters ?? "",
    widthMeters: area?.widthMeters ?? "",
    heightMeters: area?.heightMeters ?? "",
    establishedAt: area ? toDateInputValue(area.establishedAt) : getTodayLocalDate(),
    description: area?.description ?? "",
  };
}

function normalizeOptional(value) {
  return String(value ?? "").trim() || null;
}

// ============================
// COMPONENT
// ============================
function AreaFormModal({ open, area, onClose, onSuccess }) {
  const { t } = useTranslation();

  const isEdit = Boolean(area);

  const [form, setForm] = useState(() => buildInitialForm(null));
  const location = useAreaLocation(open, area, form);

  // An unmeasured legacy area can still be renamed without fabricating dimensions.
  const needsDimensions = !isEdit || hasDimensions(area) || dimensionKeys.some(key => form[key] !== "");

  const [saving, setSaving] = useState(false);

  // Store translation keys for local errors.
  // Keep Backend errors as their original messages.
  const [error, setError] = useState(null);
  const [errorIsKey, setErrorIsKey] = useState(false);

  // ============================
  // RESET FORM ON OPEN
  // ============================
  useEffect(() => {
    if (!open) return;

    setForm(buildInitialForm(area));
    setError(null);
    setErrorIsKey(false);
  }, [open, area]);

  // ============================
  // HANDLE FIELD CHANGE
  // ============================
  const handleChange = (field, value, placeId) => {
    if (field === "address" || (addressKeys.includes(field) && value !== form[field])) {
      location.addressChanged(field, value, placeId);
    }
    setForm(current => changeAreaField(current, field, value));

    setError(null);
    setErrorIsKey(false);
  };

  // ============================
  // HANDLE DIALOG CLOSE
  // ============================
  const handleOpenChange = (nextOpen) => {
    if (!nextOpen && !saving) {
      onClose?.();
    }
  };

  // ============================
  // BUILD BACKEND PAYLOAD
  // ============================
  const buildPayload = () => {
    const payload = {
      name: form.name.trim(),

      location: form.location.trim(),

      ...(needsDimensions && {
        lengthMeters: Number(form.lengthMeters),
        widthMeters: Number(form.widthMeters),
        heightMeters: Number(form.heightMeters),
      }),

      description: normalizeOptional(form.description),

      status: isEdit ? (area?.status ?? null) : null,

      address: form.address.trim(),
      ...Object.fromEntries(addressKeys.map(key => [key, form[key]])),

      establishedAt: form.establishedAt || null,

      avatarUrl: isEdit ? (area?.avatarUrl ?? null) : null,

      latitude: location.point?.latitude ?? null,
      longitude: location.point?.longitude ?? null,
    };

    if (isEdit) {
      payload.isActive = area?.isActive ?? true;
    }

    return payload;
  };

  // ============================
  // ERROR HELPERS
  // ============================
  const setLocalError = (key) => {
    setError(key);
    setErrorIsKey(true);
  };

  const setBackendError = (message, fallbackKey) => {
    if (message) {
      setError(message);
      setErrorIsKey(false);
    } else {
      setLocalError(fallbackKey);
    }
  };

  const displayError = errorIsKey && error ? t(error) : error;

  // ============================
  // SUBMIT CREATE / UPDATE
  // ============================
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving || location.busy || location.placeFailed) return;

    const name = form.name.trim();

    // Validate required name.
    if (!name) {
      setLocalError("farmAreas.nameRequired");
      return;
    }

    const addressError = addressValidationError(form);
    if (addressError) {
      setLocalError(addressError);
      return;
    }

    if (needsDimensions && !dimensionKeys.every(key => validDimension(key, form[key]))) {
      setLocalError("farmAreas.invalidDimensions");
      return;
    }

    try {
      setSaving(true);
      setError(null);
      setErrorIsKey(false);

      const payload = buildPayload();

      // CREATE / UPDATE API
      const result = isEdit
        ? await farmManagementService.updateArea(area.id, payload)
        : await farmManagementService.createArea(payload);

      // Notify parent component.
      await onSuccess?.(result, isEdit ? "update" : "create");

      onClose?.();
    } catch (err) {
      console.error("Area save failed:", err);

      setBackendError(
        err?.message,
        isEdit ? "farmAreas.updateFailed" : "farmAreas.createFailed",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => {
          if (saving || document.activeElement?.matches('[role="combobox"][aria-expanded="true"]')) {
            event.preventDefault();
          }
        }}
        onInteractOutside={(event) => {
          if (saving) {
            event.preventDefault();
          }
        }}
        className={[
          "max-h-[calc(100dvh-24px)]",
          "w-[calc(100%-24px)]",
          "sm:max-w-[620px] grid-cols-1 gap-0 overflow-y-auto scroll-pb-20",
          "rounded-2xl border-[#147e75]/20",
          "bg-[#f7fbfa] p-0",
          "text-[#153b56]",
          "shadow-2xl",
        ].join(" ")}
      >
        {!saving && (
          <DialogClose aria-label={t("farm.cancel")}
            className="absolute right-3 top-3 rounded-lg p-2 hover:bg-[#e2f2ef]">
            <X size={16} />
          </DialogClose>
        )}
        {/* ============================
            MODAL HEADER
           ============================ */}
        <DialogHeader className="border-b border-[#dcebe8] px-5 py-4 pr-12 text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#147e75]/20 bg-[#147e75]/[0.06]">
              <MapPin size={19} className="text-[#147e75]" aria-hidden="true" />
            </div>

            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-[#147e75]">
                {t("farm.farmingArea")}
              </p>

              <DialogTitle className="text-lg font-semibold text-[#153b56]">
                {isEdit ? t("farmAreas.editArea") : t("farmAreas.createArea")}
              </DialogTitle>
            </div>
          </div>

          <DialogDescription className="mt-2 text-xs text-[#526f79]">
            {isEdit
              ? t("farmAreas.editDescription")
              : t("farmAreas.createDescription")}
          </DialogDescription>
        </DialogHeader>

        {/* ============================
            CREATE / EDIT FORM
           ============================ */}
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 p-5">
            {/* AREA CODE - EDIT ONLY */}
            {isEdit && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#dcebe8] bg-[#ffffff] px-3 py-2.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#526f79]">
                  {t("farm.areaCode")}
                </span>

                <strong className="text-xs text-[#147e75]">
                  {area.code || "—"}
                </strong>

                <span className="ml-auto text-[10px] text-[#64818b]">
                  {t("farm.systemGenerated")}
                </span>
              </div>
            )}

            {/* AREA INPUT FIELDS */}
            <AreaForm
              form={form}
              onChange={handleChange}
              disabled={saving}
              needsDimensions={needsDimensions}
              legacySize={area?.areaSquareMeters}
              location={location}
            />

            {/* ERROR MESSAGE */}
            {displayError && (
              <Alert
                variant="destructive"
                role="alert"
                className="border-red-500/20 bg-red-500/[0.06] text-red-700"
              >
                <AlertDescription>{displayError}</AlertDescription>
              </Alert>
            )}
          </div>

          {/* ============================
              FORM ACTIONS
             ============================ */}
          <DialogFooter className="sticky bottom-0 mx-0! mb-0! flex-row! justify-end gap-2 border-t border-[#dcebe8] bg-[#f7fbfa] px-5 py-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={saving}
              className="border-[#dcebe8] bg-[#ffffff] text-[#416573] hover:bg-[#e8f5ef] hover:text-[#153b56]"
            >
              {t("farm.cancel")}
            </Button>

            <Button
              type="submit"
              disabled={saving || location.busy || location.placeFailed}
              className="gap-2 bg-[#147e75] font-semibold text-white hover:bg-[#106a62]"
            >
              {saving ? (
                <LoaderCircle
                  size={15}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Save size={15} aria-hidden="true" />
              )}

              {saving
                ? t("farm.saving")
                : isEdit
                  ? t("farm.saveChanges")
                  : t("farmAreas.createArea")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

AreaFormModal.propTypes = {
  open: PropTypes.bool.isRequired,
  area: PropTypes.object,
  onClose: PropTypes.func,
  onSuccess: PropTypes.func,
};

export default AreaFormModal;
