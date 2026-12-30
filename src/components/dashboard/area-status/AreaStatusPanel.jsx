import SectionState from "../states/SectionState";
import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Box, Boxes, Clock3, Layers, TriangleAlert, Warehouse, Wrench } from "lucide-react";
import useTranslation from "../../../hooks/useTranslation";
import { cardFormat } from "../stats/dashboardCards";
import { PAGE_SIZE, PREVIEW_SIZE } from "./areaStatus";
import useAreaStatus from "./useAreaStatus";
import AreaStatusTable from "./AreaStatusTable";
import AreaStatusDrawer from "./AreaStatusDrawer";
import styles from "./AreaStatus.module.css";

export default function AreaStatusPanel({ areaId, onChangeArea }) {
  const { state, key } = useLocation();
  const restore = state?.areaView?.areaId === (areaId ?? null) ? state.areaView : null;
  return <StatusView key={restore ? key : areaId || "all"} areaId={areaId}
    choose={onChangeArea} restore={restore} />;
}

function StatusView({ areaId, choose, restore }) {
  const { search } = useLocation();
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const format = { ...cardFormat(language), tr };
  const { date, number } = format;
  const query = useAreaStatus(areaId, restore);
  const { data, busy, load } = query;
  const navigate = useNavigate();
  const [selection, setSelection] = useState(restore?.selection ?? null);
  const section = useRef(null);
  useEffect(() => {
    if (!restore) return;
    const frame = requestAnimationFrame(() => section.current?.scrollIntoView?.({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [restore]);
  const area = data?.selectedArea;
  const expanded = data?.pageSize === PAGE_SIZE;
  const pages = data && Math.ceil(data.totalCount / data.pageSize);
  const offset = data && (data.page - 1) * data.pageSize;
  const unit = areaId ? tr("dãy nuôi", "rows") : tr("khu nuôi", "areas");
  const summary = data && [
    area ? [Layers, data.totalCount, tr("Tổng số dãy", "Total rows")]
      : [Warehouse, data.activeAreas, tr("Khu hoạt động", "Active areas")],
    area ? [Boxes, data.rowsWithBoxes, tr("Dãy có hộp", "Rows with boxes")]
      : [TriangleAlert, data.areasWithAlerts, tr("Khu có cảnh báo", "Areas with alerts"), "danger"],
    [Box, data.availableBoxes, tr("Hộp sẵn sàng", "Available boxes")],
    [Wrench, data.maintenanceBoxes, tr("Hộp bảo trì", "Under maintenance"), "warn"],
  ];
  const open = (item, trigger, group) => setSelection({ areaId: item.areaId, rowId: item.rowId ?? null, trigger, group });
  function showRows() {
    setSelection(null);
    if (areaId) return;
    const params = new URLSearchParams(search);
    params.set("farmingAreaId", selection.areaId);
    params.delete("lot");
    navigate("/dashboard?" + params, { state: { areaView: {
      areaId: selection.areaId, allPage: query.page, allSize: query.size,
    } } });
  }
  function showAll() {
    if (!restore?.allPage) return choose(null);
    const params = new URLSearchParams(search);
    params.set("farmingAreaId", "all");
    params.delete("lot");
    navigate("/dashboard?" + params, { state: { areaView: {
      areaId: null, page: restore.allPage, size: restore.allSize,
    } } });
  }
  function reviews(item, status = "pending") {
    const params = new URLSearchParams(search);
    params.set("farmingAreaId", item.areaId);
    if (!areaId) params.delete("lot");
    setSelection(null);
    navigate("/dashboard?" + params, { state: { review: {
      areaId: item.areaId, rowId: item.rowId ?? null, status,
    } } });
  }
  const returnState = selection && { dashboardSearch: search, areaView: {
    areaId: areaId ?? null, page: query.page, size: query.size,
    allPage: restore?.allPage, allSize: restore?.allSize,
    selection: { areaId: selection.areaId, rowId: selection.rowId, group: selection.group },
  } };
  return <section ref={section} data-open={!!selection} id="dashboard-area-status" className={styles.panel} aria-labelledby="area-status-title"
    aria-busy={!!busy} tabIndex={-1}>
    <div className={styles.heading}>
      <h2 id="area-status-title"><Warehouse aria-hidden="true" />
        {areaId ? tr("Tình trạng các dãy nuôi", "Row status") : tr("Tình trạng từng khu nuôi", "Farming area status")}
        {area && " · " + area.areaCode}
      </h2>
      {data && !selection && <span className={styles.time}><Clock3 size={17} aria-hidden="true" />
        {tr("Cập nhật lúc ", "Updated at ")}<time dateTime={data.asOfUtc}>
          {date(data.asOfUtc, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
        </time></span>}
    </div>
    {areaId && <button type="button" className={styles.back} onClick={showAll}>
      <ArrowLeft size={16} />{tr("Tất cả khu nuôi", "All areas")}</button>}
    <SectionState query={query} />
    {data && <>
      <div className={styles.summary}>
        {summary.map(([Icon, value, label, tone]) => <div key={label}>
          <Icon aria-hidden="true" data-tone={tone} /><strong data-tone={tone}>{number(value)}
            {Icon === Warehouse && "/" + number(data.totalCount)}</strong><span>{label}</span>
        </div>)}
      </div>
      {area && <div className={styles.shared}>
        <button type="button" onClick={e => open(area, e.currentTarget)}>
          <Warehouse size={18} />{tr("Chung cho khu", "Area level")} · {area.areaCode} <ArrowRight size={16} />
        </button>
        <div>
          <span>{tr("Cảnh báo vận hành", "Operational alerts")} <b data-tone={data.areaOnlyCriticalAlerts ? "danger" : undefined}>{number(data.areaOnlyOpenAlerts)}</b></span>
          <span>{tr("IoT trực tuyến", "IoT online")} <b>{data.areaOnlyDevices ? number(data.areaOnlyOnlineDevices) + "/" + number(data.areaOnlyDevices) : "—"}</b></span>
          <span>{tr("Mất kết nối", "Offline")} <b data-tone={data.areaOnlyOfflineDevices ? "danger" : undefined}>{number(data.areaOnlyOfflineDevices)}</b></span>
          <span>{tr("Chưa xác định", "Unknown")} <b>{number(data.areaOnlyUnknownDevices)}</b></span>
        </div>
        {data.areaOnlyUnverifiedAlerts > 0 && <small>{number(data.areaOnlyUnverifiedAlerts)} {tr("cảnh báo cần xác minh nguồn", "alerts need source verification")}</small>}
        {data.areaOnlyErrorDevices > 0 && <small>{number(data.areaOnlyErrorDevices)} {tr("thiết bị lỗi", "device errors")}</small>}
        {data.areaOnlyMaintenanceDevices > 0 && <small>{number(data.areaOnlyMaintenanceDevices)} {tr("thiết bị bảo trì", "under maintenance")}</small>}
      </div>}
      {data.items.length ? <AreaStatusTable data={data} onOpen={open} format={format} selection={selection} onReviews={reviews} />
        : <p role="status" className={styles.message}>{area
          ? tr("Khu này chưa có dãy nuôi.", "No rows in this area yet.")
          : tr("Chưa có khu nuôi được phân công.", "No assigned areas.")}</p>}
      {!!data.totalCount && <div className={styles.footer}>
        <span className={styles.count}>
          {tr("Hiển thị ", "Showing ")}{offset > 0 && number(offset + 1) + "–"}
          {number(offset + data.items.length)}/{number(data.totalCount)} {unit}
        </span>
        {expanded && pages > 1 && <>
          <button type="button" disabled={data.page === 1} onClick={() => load(data.page - 1)}>{tr("Trước", "Previous")}</button>
          <span>{data.page} / {pages}</span>
          <button type="button" disabled={data.page >= pages} onClick={() => load(data.page + 1)}>{tr("Sau", "Next")}</button>
        </>}
        {(expanded || data.totalCount > PREVIEW_SIZE) && <button type="button" aria-expanded={expanded}
          onClick={() => load(1, expanded ? PREVIEW_SIZE : PAGE_SIZE)}>
          {expanded ? tr("Thu gọn", "Collapse") : tr("Xem tất cả", "View all")} <ArrowRight size={16} />
        </button>}
      </div>}
    </>}
    {selection && <AreaStatusDrawer key={selection.rowId || selection.areaId} selection={selection}
      returnState={returnState} format={format} close={() => setSelection(null)}
      onRows={showRows} onReviews={reviews}
      onParent={() => setSelection({ ...selection, rowId: null, group: null })} />}
  </section>;
}

AreaStatusPanel.propTypes = { areaId: PropTypes.string, onChangeArea: PropTypes.func.isRequired };
StatusView.propTypes = { areaId: PropTypes.string, choose: PropTypes.func.isRequired, restore: PropTypes.object };
