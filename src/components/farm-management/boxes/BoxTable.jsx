import PropTypes from "prop-types";
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { useCallback, useEffect, useRef, useState } from "react";

import { useRevealActive } from "@/components/ui/PageReveal";

import { Plus, Search, Boxes } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { Card, CardContent } from "@/components/ui/card";

import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import useSelectedArea from "@/hooks/useSelectedArea";
import useTranslation from "@/hooks/useTranslation";

import farmManagementService from "@/services/farmManagementService";

import { BOX_STATUS } from "@/constants/boxStatuses";

import { formatFarmMessage } from "@/utils/farmTranslations";

import BoxRow from "./BoxRow";
import BoxGrid from "./BoxGrid";
import { rowFrame } from "@/lib/rowFrame";
import { boxHasCrab } from "@/utils/boxOccupancy";
import { AccountPagination } from "@/components/AccountPagination";
import BoxFormModal from "./BoxFormModal";
import ConfirmActionModal from "../common/ConfirmActionModal";

function BoxTable({
  initialSearch = "",
  rows = [],
  selectedRowId,
  onBoxesChanged,
}) {
  const { t, language } = useTranslation();
  const { selectedArea } = useSelectedArea();

  const isRevealActive = useRevealActive();

  // Track rows already mounted once.
  // This survives search/filter changes.
  const seenBoxIdsRef = useRef(new Set());

  // Avoid replaying animation after user interaction.
  const hasInteractedRef = useRef(false);

  const handleRowSeen = useCallback((boxId) => {
    seenBoxIdsRef.current.add(boxId);
  }, []);

  // ============================
  // SEARCH STATE
  // ============================
  const [search, setSearch] = useState(initialSearch);

  // ============================
  // CREATE / EDIT STATE
  // ============================
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBox, setEditingBox] = useState(null);
  const [modalRow, setModalRow] = useState(null);
  const [initialPosition, setInitialPosition] = useState(null);
  const [inventory, setInventory] = useState(null);

  // ============================
  // CLEAR BOX STATE
  // ============================
  const [clearingBox, setClearingBox] = useState(null);
  const [clearing, setClearing] = useState(false);

  // Store local error keys separately from
  // raw Backend error messages.
  const [clearError, setClearError] = useState(null);
  const [clearErrorIsKey, setClearErrorIsKey] = useState(false);

  // ============================
  // SAFE DATA
  // ============================
  const safeRows = Array.isArray(rows) ? rows : [];

  const selectedRow = safeRows.find((row) => row.id === selectedRowId) ?? null;

  // ============================
  // FILTER BOXES
  // ============================
  const [index, setIndex] = useState(1);
  const [size, setSize] = useState(10);
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const frame = rowFrame(selectedRow);
  const configured = Boolean(frame);
  const allBoxes = inventory?.row === selectedRow && inventory?.retry === retry ? inventory.items : null;
  const available = selectedRow?.capacity > 0
    ? selectedRow.capacity - (allBoxes?.length ?? selectedRow.boxCount ?? 0) : 100;
  const maxCount = Math.min(100, Math.max(0, available));
  const canCreate = Boolean(selectedRow) && maxCount > 0;
  // The grid always covers the whole row, even on a filtered or paginated table.
  useEffect(() => {
    if (!configured || !selectedRow) return;
    const controller = new AbortController();
    const { signal } = controller;
    farmManagementService.getBoxes({ farmingRowId: selectedRow.id, signal })
      .then(items => {
        if (!signal.aborted) setInventory({ row: selectedRow, retry, items: items.filter(b => b.farmingRowId === selectedRow.id) });
      })
      .catch(() => { if (!signal.aborted) setInventory({ row: selectedRow, retry, items: false }); });
    return () => controller.abort();
  }, [configured, selectedRow, retry]);
  const query = JSON.stringify([selectedRowId, search, index, size, retry]);
  useEffect(() => {
    if (!selectedRow) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await farmManagementService.getBoxPage(
          selectedRow.id, search, index, size, controller.signal,
        );
        if (controller.signal.aborted) return;
        const pages = Math.max(1, Math.ceil(data.totalCount / size));
        if (index > pages) { setIndex(pages); return; }
        setResult({ query, row: selectedRow, items: data.items, total: data.totalCount, pages });
      } catch (err) {
        if (!controller.signal.aborted) setResult({ query, row: selectedRow, error: err.message || "Error" });
      }
    }, search ? 220 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [selectedRow, query, search, index, size]);

  const current = result?.query === query && result.row === selectedRow ? result : null;
  const filteredBoxes = current?.items ?? [];
  const page = {
    index, size, total: current?.total ?? 0, pages: current?.pages ?? 1,
    first: (index - 1) * size + 1, last: (index - 1) * size + filteredBoxes.length,
    go: (number, nextSize = size) => { setIndex(number); setSize(nextSize); },
  };

  const tableColumns = [
    {
      key: "box",
      label: t("farmBoxes.boxColumn"),
    },
    {
      key: "row",
      label: t("farmBoxes.rowColumn"),
    },
    {
      key: "status",
      label: t("farm.status"),
    },
    {
      key: "crabs",
      label: t("farm.crabs"),
    },
    {
      key: "crabTag",
      label: t("farmBoxes.crabTag"),
    },
    {
      key: "qr",
      label: t("farmBoxes.qrColumn"),
    },
    {
      key: "actions",
      label: t("farm.actions"),
    },
  ];

  // ============================
  // ERROR HELPERS
  // ============================
  const setLocalClearError = (key) => {
    setClearError(key);
    setClearErrorIsKey(true);
  };

  const setBackendClearError = (message, fallbackKey) => {
    if (message) {
      setClearError(message);
      setClearErrorIsKey(false);
    } else {
      setLocalClearError(fallbackKey);
    }
  };

  const displayClearError =
    clearErrorIsKey && clearError ? t(clearError) : clearError;

  // ============================
  // CREATE BOX
  // ============================
  const handleCreate = (position = null) => {
    if (!canCreate) return;

    setInitialPosition(position?.tierNumber ? position : null);
    setEditingBox(null);
    setModalRow(selectedRow);
    setModalOpen(true);
  };

  // ============================
  // EDIT BOX
  // ============================
  const handleEdit = (box) => {
    setInitialPosition(null);
    const parentRow =
      safeRows.find((row) => row.id === box.farmingRowId) ?? selectedRow;

    setEditingBox(box);
    setModalRow(parentRow);
    setModalOpen(true);
  };

  // ============================
  // CLOSE CREATE / EDIT MODAL
  // ============================
  const handleClose = useCallback(() => {
    setModalOpen(false);
    setEditingBox(null);
    setModalRow(null);
  }, []);

  // ============================
  // HANDLE SAVE SUCCESS
  // ============================
  const handleSuccess = async () => {
    setRetry(n => n + 1);
    try {
      await onBoxesChanged?.();
    } catch (error) {
      console.error("Box refresh failed:", error);
    }
  };

  // ============================
  // REQUEST CLEAR BOX
  // ============================
  const handleClearRequest = (box) => {
    setClearingBox(box);

    setClearError(null);
    setClearErrorIsKey(false);

    if (boxHasCrab(box)) {
      setLocalClearError("farmBoxes.containsCrab");
    }
  };

  // ============================
  // CLOSE CLEAR MODAL
  // ============================
  const handleClearClose = useCallback(() => {
    if (clearing) return;

    setClearingBox(null);
    setClearError(null);
    setClearErrorIsKey(false);
  }, [clearing]);

  // ============================
  // CONFIRM CLEAR BOX
  // ============================
  const handleClearConfirm = async () => {
    if (!clearingBox?.id || clearing || clearError) {
      return;
    }

    // Box must not contain a crab.
    if (boxHasCrab(clearingBox)) {
      setLocalClearError("farmBoxes.containsCrab");
      return;
    }

    const status = String(clearingBox.status ?? "").toLowerCase();

    // An empty box cannot be cleared again.
    if (status === "empty") {
      setLocalClearError("farmBoxes.alreadyEmpty");
      return;
    }

    try {
      setClearing(true);
      setClearError(null);
      setClearErrorIsKey(false);

      // Reset box status to Empty.
      // Keep Backend status values unchanged.
      await farmManagementService.updateBox(
        clearingBox.id,
        {
          code: clearingBox.code,
          expectedCode: clearingBox.code,
          expectedStatus: clearingBox.status,
          status: BOX_STATUS.EMPTY,
          isOccupied: false,
        },
      );

      // Update local box data if available.


      setClearingBox(null);

      // Refresh box inventory.
      try {
        await onBoxesChanged?.();
      } catch (refreshError) {
        console.error("Refresh after clearing box failed:", refreshError);
      }
    } catch (error) {
      console.error("Clear box failed:", error);

      setBackendClearError(error?.message, "farmBoxes.clearFailed");
    } finally {
      setClearing(false);
    }
  };

  return (
    <>
      {/* ============================
          BOX INVENTORY SECTION
         ============================ */}
      <section
        aria-label={t("farmBoxes.inventoryAria")}
        className="mb-6 min-w-0"
      >
        {/* HEADER */}
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.15em] text-[#147e75]">
              {t("farmBoxes.category")}
            </p>

            <h2 className="text-xl font-semibold tracking-tight text-[#153b56]">
              {t("farmBoxes.inventory")}
            </h2>

            <p className="mt-2 text-xs text-[#526f79]">
              {selectedRow
                ? formatFarmMessage(t("farmBoxes.boxesInside"), {
                    row: selectedRow.name,
                  })
                : t("farmBoxes.selectRowBeforeCreate")}
            </p>
          </div>

          {/* SEARCH & CREATE */}
          <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
            {/* SEARCH INPUT */}
            <div className="relative min-w-0 flex-1 sm:min-w-[230px]">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#64818b]"
              />

              <Input
                type="search"
                aria-label={t("farmBoxes.search")}
                value={search}
                onChange={(event) => {
                  hasInteractedRef.current = true;
                  setIndex(1);
                  setSearch(event.target.value);
                }}
                placeholder={t("farmBoxes.searchPlaceholder")}
                className={[
                  "h-10 w-full pl-9",
                  "border-[#dcebe8] bg-[#ffffff]",
                  "text-[#244b60]",
                  "placeholder:text-[#64818b]",
                  "focus-visible:border-[#147e75]/40",
                  "focus-visible:ring-[#147e75]/15",
                ].join(" ")}
              />
            </div>

            {/* CREATE BOX BUTTON */}
            <Button
              type="button"
              disabled={!canCreate}
              onClick={handleCreate}
              title={
                !selectedRow
                  ? t("farmBoxes.selectRowFirst")
                  : !canCreate
                    ? t("farmBoxes.capacityReached")
                    : t("farmBoxes.createBox")
              }
              className="h-10 gap-2 bg-[#147e75] font-semibold text-white hover:bg-[#106a62] disabled:opacity-40"
            >
              <Plus size={15} aria-hidden="true" />

              {t("farmBoxes.newBox")}
            </Button>
          </div>
        </div>

        {selectedRow && (frame ? (
          allBoxes === false ? <p role="alert" className="mb-4 text-sm text-amber-900">
            {language === "en" ? "Could not load rack positions. " : "Không tải được sơ đồ kệ. "}
            <button className="font-medium underline" onClick={() => setRetry(n => n + 1)}>{t("simulation.retry")}</button>
          </p> : allBoxes ? <BoxGrid frame={frame} boxes={allBoxes}
            onPick={(position, box) => box ? handleEdit(box) : handleCreate(position)} />
          : <p role="status" className="mb-4 text-sm">{language === "en" ? "Loading rack…" : "Đang tải sơ đồ kệ…"}</p>
        ) : <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {language === "en" ? "Set tiers and columns on this row to place boxes in 3D." :
            "Nhập số tầng và số cột trong Sửa dãy để tự xếp các hộp lên kệ 3D."}
        </p>)}
        {!selectedRowId ? (
          <Card className="border-dashed border-[#147e75]/15 bg-[#147e75]/[0.015] shadow-none">
            <CardContent className="flex flex-col items-center px-6 py-10 text-center">
              <Boxes
                size={25}
                aria-hidden="true"
                className="mb-4 text-[#147e75]"
              />

              <h3 className="text-sm font-semibold text-[#244b60]">
                {t("farmBoxes.selectRow")}
              </h3>

              <p className="mt-2 max-w-md text-xs leading-relaxed text-[#526f79]">
                {t("farmBoxes.selectRowDescription")}
              </p>
            </CardContent>
          </Card>
        ) : !current ? (
          <p role="status">{language === "en" ? "Loading boxes…" : "Đang tải hộp…"}</p>
        ) : current.error ? (
          <div role="alert">{current.error} <Button onClick={() => setRetry(n => n + 1)}>
            {language === "en" ? "Retry" : "Thử lại"}
          </Button></div>
        ) : filteredBoxes.length === 0 ? (
          /* ============================
              EMPTY / NO SEARCH RESULTS
             ============================ */
          <Card className="border-dashed border-[#dcebe8] bg-[#ffffff] shadow-none">
            <CardContent className="flex flex-col items-center px-6 py-10 text-center">
              <Boxes
                size={25}
                aria-hidden="true"
                className="mb-4 text-[#147e75]"
              />

              <h3 className="text-sm font-semibold text-[#153b56]">
                {search.trim()
                  ? t("farmBoxes.noSearchResults")
                  : t("farmBoxes.emptyTitle")}
              </h3>

              <p className="mt-2 text-xs text-[#526f79]">
                {search.trim()
                  ? t("farmBoxes.searchSuggestion")
                  : t("farmBoxes.emptyDescription")}
              </p>

              {!search.trim() && (
                <Button
                  type="button"
                  onClick={handleCreate}
                  disabled={!canCreate}
                  className="mt-5 gap-2 bg-[#147e75] text-white hover:bg-[#106a62]"
                >
                  <Plus size={15} aria-hidden="true" />

                  {t("farmBoxes.createFirst")}
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          /* ============================
              BOX INVENTORY TABLE
             ============================ */
          <Card className="min-w-0 gap-0 overflow-hidden border-[#dcebe8] bg-[#ffffff] py-0 shadow-none">
            <div className="w-full overflow-x-auto">
              <Table className="min-w-[850px]">
                <TableHeader>
                  <TableRow className="border-[#dcebe8] hover:bg-transparent">
                    {tableColumns.map((column) => (
                      <TableHead
                        key={column.key}
                        className={[
                          "h-11 text-[10px]",
                          "font-bold uppercase tracking-wider",
                          "text-[#64818b]",
                          column.key === "actions" ? "text-right" : "",
                        ].join(" ")}
                      >
                        {column.label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {filteredBoxes.map((box, index) => {
                    const boxId = String(box.id);

                    const animateEntrance =
                      isRevealActive &&
                      !hasInteractedRef.current &&
                      !seenBoxIdsRef.current.has(boxId);

                    return (
                      <BoxRow
                        key={box.id}
                        box={box}
                        index={page.first - 1 + index}
                        animateEntrance={animateEntrance}
                        onRowSeen={handleRowSeen}
                        onEdit={handleEdit}
                        onClear={handleClearRequest}
                      />
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            {page.pages > 1 || page.size !== 10 ? (
              <AccountPagination page={page} english={language === "en"} kind="boxes" />
            ) : null}
          </Card>
        )}
      </section>

      {/* ============================
          CREATE / EDIT BOX MODAL
         ============================ */}
      <BoxFormModal
        open={modalOpen}
        box={editingBox}
        frame={frame}
        boxes={allBoxes || null}
        initialPosition={initialPosition}
        farmingRowId={modalRow?.id}
        maxCount={maxCount}
        inventoryFailed={allBoxes === false}
        reloadInventory={() => setRetry(n => n + 1)}
        rowName={modalRow?.name}
        areaName={selectedArea?.name}
        onClose={handleClose}
        onSuccess={handleSuccess}
      />

      {/* ============================
          CONFIRM CLEAR BOX MODAL
         ============================ */}
      <ConfirmActionModal
        open={Boolean(clearingBox)}
        title={t("farmBoxes.clearBox")}
        itemName={clearingBox?.code}
        itemLabel={t("farm.selectedBoxLabel")}
        description={t("farmBoxes.clearDescription")}
        warning={t("farmBoxes.clearWarning")}
        processing={clearing}
        error={displayClearError}
        confirmDisabled={
          Boolean(clearError) || (clearingBox ? boxHasCrab(clearingBox) : true)
        }
        confirmLabel={t("farmBoxes.clearBox")}
        processingLabel={t("farm.clearing")}
        onClose={handleClearClose}
        onConfirm={handleClearConfirm}
      />
    </>
  );
}

export default BoxTable;

BoxTable.propTypes = {
  initialSearch: PropTypes.string,
  rows: PropTypes.array,
  selectedRowId: PropTypes.string,
  onBoxesChanged: PropTypes.func,
};
