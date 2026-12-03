// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import { useCallback, useEffect, useState } from "react";

import useSelectedArea from "../hooks/useSelectedArea";
import useFarmManagement from "../hooks/useFarmManagement";

import PageReveal from "../components/ui/PageReveal";

import FarmManagementHeader from "../components/farm-management/FarmManagementHeader";
import FarmManagementLoading from "../components/farm-management/FarmManagementLoading";
import FarmManagementError from "../components/farm-management/FarmManagementError";

import FarmSummaryGrid from "../components/farm-management/summary/FarmSummaryGrid";

import AreaList from "../components/farm-management/areas/AreaList";
import RowList from "../components/farm-management/rows/RowList";
import BoxTable from "../components/farm-management/boxes/BoxTable";

import ArchivedAreaList from "../components/farm-management/archive/ArchivedAreaList";
import ArchivedRowList from "../components/farm-management/archive/ArchivedRowList";

function FarmManagement() {
  const { selectedAreaId } = useSelectedArea();

  // Currently selected farming row
  const [selectedRowId, setSelectedRowId] = useState(null);

  // Archive refresh signals
  const [archivedAreasVersion, setArchivedAreasVersion] = useState(0);

  const [archivedRowsVersion, setArchivedRowsVersion] = useState(0);

  const {
    areas,
    rows,
    boxes,
    loading,
    refreshing,
    error,
    reload,
    upsertRow,
    upsertBox,
    removeRow,
    removeArea,
  } = useFarmManagement(selectedAreaId);

  // Reset selected row when area changes
  useEffect(() => {
    setSelectedRowId(null);
  }, [selectedAreaId]);

  // Clear selection if row no longer exists
  useEffect(() => {
    if (selectedRowId && !rows.some((row) => row.id === selectedRowId)) {
      setSelectedRowId(null);
    }
  }, [rows, selectedRowId]);

  // 2026-12-03 15:35 (+07): khu chỉ có một hàng nuôi thì tự chọn hàng đó để danh sách hộp hiện ngay.
  useEffect(() => {
    if (rows.length === 1) {
      setSelectedRowId((current) => current ?? rows[0].id);
    }
  }, [rows, selectedAreaId]);

  // Called after deactivating an area
  const handleAreaDeactivated = useCallback(
    (areaId) => {
      if (!areaId) return;

      removeArea(areaId);

      setArchivedAreasVersion((current) => current + 1);
    },
    [removeArea],
  );

  // Called after deactivating a row
  const handleRowDeactivated = useCallback(
    (rowId) => {
      if (!rowId) return;

      removeRow(rowId);

      setSelectedRowId((current) => (current === rowId ? null : current));

      setArchivedRowsVersion((current) => current + 1);
    },
    [removeRow],
  );

  // Refresh active data after area restoration
  const handleAreasChanged = useCallback(async () => {
    await reload();

    setArchivedRowsVersion((current) => current + 1);
  }, [reload]);

  // Refresh active data after row restoration
  const handleRowsChanged = useCallback(async () => {
    await reload();
  }, [reload]);

  // 2026-12-02 23:55 (+07): đã chọn khu thì chỉ hiện khu đó (thẻ khu + số "Khu vực"); bấm "Xem tất cả khu vực" để hiện lại.
  const visibleAreas = selectedAreaId
    ? areas.filter((area) => area.id === selectedAreaId)
    : areas;

  if (loading) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
        <FarmManagementLoading />
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
        <FarmManagementError message={error} onRetry={reload} />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] space-y-6 text-[#153b56]">
      {/* HEADER */}
      <PageReveal delay={0}>
        <FarmManagementHeader refreshing={refreshing} onRefresh={reload} />
      </PageReveal>

      {/* SUMMARY */}
      <PageReveal delay={80}>
        <FarmSummaryGrid areas={visibleAreas} rows={rows} boxes={boxes} />
      </PageReveal>

      {/* ACTIVE FARMING AREAS */}
      <PageReveal delay={0}>
        <AreaList
          areas={visibleAreas}
          rows={rows}
          onAreasChanged={reload}
          onAreaDeactivated={handleAreaDeactivated}
        />
      </PageReveal>

      {/* ACTIVE FARMING ROWS */}
      <PageReveal delay={0}>
        <RowList
          rows={rows}
          selectedRowId={selectedRowId}
          onSelectRow={setSelectedRowId}
          onRowsChanged={reload}
          onRowSaved={upsertRow}
          onRowDeactivated={handleRowDeactivated}
        />
      </PageReveal>

      {/* ACTIVE FARMING BOXES */}
      <PageReveal delay={0}>
        <BoxTable
          boxes={boxes}
          rows={rows}
          selectedRowId={selectedRowId}
          onBoxesChanged={reload}
          onBoxSaved={upsertBox}
        />
      </PageReveal>

      {/* ARCHIVED AREAS */}
      {/* 2026-12-03 00:05 (+07): khu đã đóng không thuộc khu đang chọn nên chỉ hiện khi xem tất cả khu. */}
      {!selectedAreaId && (
        <PageReveal delay={0}>
          <ArchivedAreaList
            refreshKey={archivedAreasVersion}
            onAreasChanged={handleAreasChanged}
          />
        </PageReveal>
      )}

      {/* ARCHIVED ROWS */}
      <PageReveal delay={0}>
        <ArchivedRowList
          activeAreas={areas}
          refreshKey={archivedRowsVersion}
          onRowsChanged={handleRowsChanged}
        />
      </PageReveal>
    </main>
  );
}

export default FarmManagement;
