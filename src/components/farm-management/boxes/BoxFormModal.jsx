import PropTypes from "prop-types";
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { useEffect, useState } from "react";

import { Box, Save, LoaderCircle } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";

import { Alert, AlertDescription } from "@/components/ui/alert";

import { BOX_STATUS } from "@/constants/boxStatuses";

import farmManagementService from "@/services/farmManagementService";

import useTranslation from "@/hooks/useTranslation";

import BoxForm from "./BoxForm";
import BoxGrid from "./BoxGrid";
import { slotKey, toggleBoxSlot } from "@/lib/boxPositions";

// ============================
// DEFAULT BOX FORM
// ============================
const emptyForm = {
  code: "",
  status: BOX_STATUS.EMPTY,
  isOccupied: false,
};

// ============================
// INITIAL FORM VALUES
// ============================
function buildInitialForm(box) {
  if (!box) {
    return { ...emptyForm };
  }

  return {
    code: box.code ?? "",
    status: box.status ?? BOX_STATUS.EMPTY,
    isOccupied: Boolean(box.isOccupied),
  };
}

function BoxFormModal({
  open,
  box,
  farmingRowId,
  frame,
  boxes,
  initialPosition,
  inventoryFailed,
  reloadInventory,
  maxCount = 100,
  rowName,
  areaName,
  onClose,
  onSuccess,
}) {
  const { t, language } = useTranslation();
  const [quantity, setQuantity] = useState("1");
  const [position, setPosition] = useState(null);
  const [placement, setPlacement] = useState("auto");
  const [choices, setChoices] = useState([]);

  const isEdit = Boolean(box);
  const en = language === "en";
  const mode = isEdit ? "edit" : frame ? placement : "auto";
  const manual = mode === "manual";
  const taken = new Set(boxes?.map(slotKey));
  const selected = manual ? choices.filter(p => !taken.has(slotKey(p))) : [];
  const count = manual ? selected.length : Number(quantity);
  const waiting = Boolean(frame && !boxes);
  const invalidCount = !Number.isInteger(count) || count < 1 || count > maxCount;

  // ============================
  // FORM STATE
  // ============================
  const [form, setForm] = useState(() => ({
    ...emptyForm,
  }));

  const [saving, setSaving] = useState(false);

  // Local validation errors use translation keys.
  // Backend errors keep their original messages.
  const [error, setError] = useState(null);
  const [errorIsKey, setErrorIsKey] = useState(false);

  // ============================
  // RESET FORM ON OPEN
  // ============================
  useEffect(() => {
    if (!open) return;

    setQuantity("1");
    setPosition(null);
    setPlacement(initialPosition && !box ? "manual" : "auto");
    setChoices(initialPosition && !box ? [initialPosition] : []);
    setForm(buildInitialForm(box));
    setError(null);
    setErrorIsKey(false);
  }, [open, box, initialPosition]);

  // ============================
  // HANDLE FORM CHANGES
  // ============================
  const handleChange = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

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
  // CREATE / EDIT BOX
  // ============================
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving || (!isEdit && waiting)) return;

    // Creating a box requires a selected row.
    if (!isEdit && !farmingRowId) {
      setLocalError("farmBoxes.rowRequired");
      return;
    }

    // Editing an existing box requires a code.
    if (isEdit && !form.code.trim()) {
      setLocalError("farmBoxes.codeRequired");
      return;
    }

    try {
      setSaving(true);
      setError(null);
      setErrorIsKey(false);

      let savedBox;

      if (isEdit) {
        // ============================
        // EDIT EXISTING BOX
        // ============================
        const nextCode = form.code.trim();

        const codeChanged = nextCode !== (box.code ?? "");

        const statusChanged = form.status !== box.status;

        const isOccupied = Boolean(box.isOccupied);

        savedBox = box;

        // Administrator configuration uses one PUT, never the Staff-only
        // operational PATCH. BE independently validates actual occupancy.
        const moved = position && (box.tierNumber !== position.tierNumber || box.columnNumber !== position.columnNumber);
        if (moved || codeChanged || (!isOccupied && statusChanged)) {
          savedBox = await farmManagementService.updateBox(box.id, {
            ...(moved && { ...position, expectedTierNumber: box.tierNumber, expectedColumnNumber: box.columnNumber }),
            code: nextCode,
            expectedCode: box.code,
            expectedStatus: box.status,
            status: isOccupied ? box.status : form.status,
            isOccupied,
          });
        }
      } else {
        // ============================
        // CREATE NEW BOX
        // ============================
        if (invalidCount) {
          setBackendError(language === "en" ? `Enter 1–${maxCount} boxes.` : `Nhập từ 1 đến ${maxCount} hộp.`);
          return;
        }
        savedBox = count === 1
          ? await farmManagementService.createBox(farmingRowId, selected[0])
          : await farmManagementService.createBoxes(farmingRowId, count, manual ? selected : undefined);
      }

      // Notify parent component.
      await onSuccess?.(savedBox, isEdit ? "update" : "create");

      // Close after successful operation.
      onClose?.();
    } catch (err) {
      if (err?.status === 409 && frame) {
        reloadInventory?.();
        if (!isEdit) {
          setBackendError([err.message, en ? "No boxes were created. Check the refreshed rack before saving again." :
            "Chưa tạo hộp nào. Kiểm tra lại sơ đồ vừa cập nhật trước khi lưu."].join(" "));
          return;
        }
      }

      setBackendError(
        err?.message,
        isEdit ? "farmBoxes.updateFailed" : "farmBoxes.createFailed",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={!saving}
        onEscapeKeyDown={(event) => {
          if (saving) {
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
          "max-w-[620px] gap-0 overflow-y-auto sm:max-w-[620px]",
          "rounded-2xl border-[#147e75]/20",
          "bg-[#f7fbfa] p-0",
          "text-[#153b56] shadow-2xl",
        ].join(" ")}
      >
        {/* ============================
            MODAL HEADER
           ============================ */}
        <DialogHeader className="border-b border-[#dcebe8] px-5 py-4 pr-12 text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#147e75]/20 bg-[#147e75]/[0.06]">
              <Box size={19} className="text-[#147e75]" aria-hidden="true" />
            </div>

            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-[#147e75]">
                {t("farm.farmBox")}
              </p>

              <DialogTitle className="text-lg font-semibold text-[#153b56]">
                {isEdit ? t("farmBoxes.editBox") : t("farmBoxes.createBox")}
              </DialogTitle>
            </div>
          </div>

          <DialogDescription className="mt-2 text-xs text-[#526f79]">
            {isEdit
              ? t("farmBoxes.editDescription")
              : en ? "Each new box gets a code automatically." : "Mỗi hộp mới sẽ được cấp mã tự động."}
          </DialogDescription>
        </DialogHeader>

        {/* ============================
            CREATE / EDIT FORM
           ============================ */}
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 px-4 py-4 sm:px-5">
            {/* ============================
                SELECTED FARM STRUCTURE
               ============================ */}
            <div className="grid grid-cols-2 gap-3">
              {/* FARMING AREA */}
              <div className="min-w-0 rounded-lg border border-[#dcebe8] bg-[#ffffff] px-3 py-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#64818b]">
                  {t("farm.farmingArea")}
                </span>

                <strong className="mt-1 block truncate text-xs text-[#244b60]">
                  {areaName || t("farm.selectedArea")}
                </strong>
              </div>

              {/* FARMING ROW */}
              <div className="min-w-0 rounded-lg border border-[#dcebe8] bg-[#ffffff] px-3 py-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#64818b]">
                  {t("farm.farmingRow")}
                </span>

                <strong className="mt-1 block truncate text-xs text-[#244b60]">
                  {rowName || t("farm.selectedRow")}
                </strong>
              </div>
            </div>

            {/* ============================
                NEW BOX INFORMATION
               ============================ */}
            {!isEdit && (
              <fieldset className="space-y-3" disabled={saving}>
                <legend className="mb-2 text-sm font-semibold">{en ? "Placement" : "Cách xếp hộp"}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ["auto", en ? "Automatic" : "Tự động xếp"],
                    ["manual", en ? "Choose slots" : "Chọn thủ công"],
                  ].map(([value, label]) => (
                    <label key={value} className={"flex items-center gap-2 rounded-lg border px-2.5 py-3 text-xs font-semibold sm:text-sm " +
                      (mode === value ? "border-teal-600 bg-teal-50 text-teal-900" : "border-[#c9dddf] bg-white text-[#34576b]") +
                      (value === "manual" && !frame ? " opacity-50" : " cursor-pointer")}>
                      <input type="radio" name="placement" className="size-4 shrink-0 accent-[#147e75]"
                        value={value} checked={mode === value} disabled={value === "manual" && !frame}
                        onChange={() => { setPlacement(value); setError(null); }} />
                      {label}
                    </label>
                  ))}
                </div>
                {!maxCount ? <p role="alert" className="text-sm text-amber-800">
                  {en ? "No available slots." : "Dãy đã hết ô trống."}
                </p> : manual ? (
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-[#486778]">
                    <span>{en ? "Select one or more free slots." : "Bấm chọn một hoặc nhiều ô trống."}</span>
                    <strong role="status" className="text-[#147e75]">{en ? "Selected" : "Đã chọn"} {count}/{maxCount} {en ? "slots" : "ô"}</strong>
                  </div>
                ) : (
                  <label className="flex items-center justify-between gap-3 text-sm text-[#244b60]">
                    <span>{en ? "Number of boxes" : "Số hộp cần tạo"} (1–{maxCount})</span>
                    <input className="w-24 rounded-lg border border-[#c9dddf] bg-white px-3 py-2"
                      type="number" min="1" max={maxCount} step="1" required value={quantity}
                      onChange={event => { setQuantity(event.target.value); setError(null); }} />
                  </label>
                )}
              </fieldset>
            )}

            {/* ============================
                EDIT BOX FORM
               ============================ */}
            {isEdit && (
              <BoxForm
                form={form}
                onChange={handleChange}
                disabled={saving}
                isOccupied={Boolean(box?.isOccupied)}
              />
            )}

            {waiting && (inventoryFailed ? <p role="alert" className="text-sm text-amber-800">
              {en ? "Could not load rack positions. " : "Không tải được sơ đồ kệ. "}
              <button type="button" onClick={reloadInventory} className="font-semibold underline">{t("simulation.retry")}</button>
            </p> : <p role="status" className="text-sm">{en ? "Loading rack…" : "Đang tải sơ đồ kệ…"}</p>)}
            {frame && boxes && <BoxGrid mode={mode} frame={frame} boxes={boxes} current={box} position={position}
              quantity={count} limit={maxCount} selectedSlots={selected} disabled={saving}
              onPick={slot => {
                if (manual) setChoices(slot ? toggleBoxSlot(selected, slot, maxCount) : []);
                else if (isEdit) setPosition(slot);
                setError(null);
              }} />}
            {!isEdit && !frame && <p className="text-xs text-amber-800">
              {language === "en" ? "Positions will be assigned when this row has tiers and columns." :
                "Hộp sẽ được xếp khi dãy có số tầng và số cột."}
            </p>}
            {displayError && (
              <Alert
                variant="destructive"
                role="alert"
                className="border-red-500/20 bg-red-500/[0.06] text-red-800"
              >
                <AlertDescription>{displayError}</AlertDescription>
              </Alert>
            )}
          </div>

          {/* ============================
              MODAL FOOTER
             ============================ */}
          <DialogFooter className="mx-0 mb-0 flex flex-row justify-end gap-2 border-t border-[#dcebe8] px-5 py-4">
            {/* CANCEL */}
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={saving}
              className="border-[#dcebe8] bg-[#ffffff] text-[#416573] hover:bg-[#e8f5ef] hover:text-[#153b56]"
            >
              {t("farm.cancel")}
            </Button>

            {/* SAVE / CREATE */}
            <Button
              type="submit"
              disabled={saving || (!isEdit && (waiting || invalidCount))}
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
                  : count > 1 && !invalidCount ? (en ? `Create ${count} boxes` : `Tạo ${count} hộp`) : t("farmBoxes.createBox")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default BoxFormModal;

BoxFormModal.propTypes = {
  open: PropTypes.bool,
  box: PropTypes.object,
  farmingRowId: PropTypes.string,
  frame: PropTypes.object,
  boxes: PropTypes.array,
  initialPosition: PropTypes.object,
  inventoryFailed: PropTypes.bool,
  reloadInventory: PropTypes.func,
  maxCount: PropTypes.number,
  rowName: PropTypes.string,
  areaName: PropTypes.string,
  onClose: PropTypes.func,
  onSuccess: PropTypes.func,
};
